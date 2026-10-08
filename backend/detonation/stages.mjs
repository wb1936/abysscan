// Default job stages that run the images for real (docs/SPEC.md 5.1, 6.3, 6.4; contracts: jobs.mjs `defaultStages`).
// Every container goes through `runContainer`, so the 6.3 flags and the isolation check apply to each of them.
// Run where `docker` and the runsc debug logs (/var/log/runsc/<container id>/) are both reachable: Linux or WSL.
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RUNSC_LOG_ROOT, classifyExit, runContainer } from './containers.mjs';
import { parseTraceDir } from './trace.mjs';

export { RUNSC_LOG_ROOT };
// M1 runs py, sh and Node scripts for real (the runner argument is the JOB_KIND); every other type stays unexecuted.
const KIND_BY_TYPE = { py: 'py', sh: 'sh', 'js-node': 'node' };
const COLLECT_WALL_MS = 7_000; // under the 10 s collecting stage cap, which also covers the trace parse
const ANALYSE_WALL_MS = 30_000; // SPEC 5.1: 30 s run per analysing attempt
const CONTAINER_ID = /^[0-9a-f]{64}$/;
const SECRET_NAME_RE = /KEY|TOKEN|SECRET/;
const DIFF_SUMMARY_ITEMS = 50;
const MAX_ARTIFACT_BYTES = 8 * 1024 * 1024; // SPEC 7.3
const ARTIFACT_STDOUT_BYTES = Math.ceil(MAX_ARTIFACT_BYTES * 4 / 3) + 64 * 1024; // base64 of the artifacts plus the script's own lines and JSON framing
const ARTIFACT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.(?:png|svg|json|txt|csv)$/;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

const secretValues = env => Object.entries(env).filter(([name, value]) => SECRET_NAME_RE.test(name.toUpperCase()) && typeof value === 'string' && value.length >= 4).map(([, value]) => value);

/**
 * The harness prints {"artifacts": {"<name>": "<base64>"}} as the last line of stdout (deploy/detonation/analyse/harness.py).
 * Returns `{name: Buffer}` for allowlisted names, 8 MB in total; an absent, cut or malformed line gives `{}`.
 */
function parseArtifacts(stdout) {
  let listed;
  try {
    listed = JSON.parse(stdout.trimEnd().split('\n').at(-1)).artifacts;
  } catch {
    return {};
  }
  const artifacts = {};
  let total = 0;
  for (const [name, text] of Object.entries(listed && typeof listed === 'object' ? listed : {})) {
    if (!ARTIFACT_RE.test(name) || typeof text !== 'string' || !BASE64_RE.test(text)) continue;
    const data = Buffer.from(text, 'base64');
    if (total + data.length > MAX_ARTIFACT_BYTES) continue;
    artifacts[name] = data;
    total += data.length;
  }
  return artifacts;
}

/** The receipt record of one finished container: the isolation facts plus Docker's exit classification (6.4 Limits). */
function receiptRecord(result, flags) {
  if (!result.inspectJson) throw new Error('docker inspect failed after the run.');
  return { ...result.isolation, exit: classifyExit(result.inspectJson, { timedOut: result.timedOut, ...flags }) };
}

/** `{detonate, parseTrace, collect, runScript}` for `createJobController`; `runscLogRoot` and the image names are injectable. */
export function createStages({ env = process.env, runscLogRoot = RUNSC_LOG_ROOT } = {}) {
  const secrets = secretValues(env);
  const imageOf = role => env[`DETONATION_${role.toUpperCase()}_IMAGE`] || `detonation-ocean/${role}`;
  const run = (ctx, role, spec) => runContainer({ docker: ctx.docker, jobId: ctx.jobId, role, image: imageOf(role), jobDir: ctx.jobDir, itemIndex: ctx.itemIndex, secrets, ...spec });

  return {
    /**
     * Runs the sample through the runner in the `runsc-trace` container. A type that M1 does not run gets runner kind
     * `inspect`, which run.sh rejects (exit 64) without touching the sample; the container still goes in the receipt.
     */
    async detonate(ctx) {
      const kind = ctx.typed.path === 'run' ? KIND_BY_TYPE[ctx.typed.detectedType] : undefined;
      const result = await run(ctx, 'detonate', { wallClockMs: ctx.caps.detonate, command: [kind ?? 'inspect'] });
      const record = receiptRecord(result);
      ctx.detonation = { id: JSON.parse(result.inspectJson)[0].Id, record, runnable: kind !== undefined };
      return { containers: [record] };
    },

    /**
     * Parses the detonate container's runsc log, then deletes that log directory. Adds `limits` evidence from the exit
     * classification and the trace. Fails the job when the log is missing or a runnable sample never started (no evidence
     * must not read as a clean run).
     */
    async parseTrace(ctx) {
      const { id, record, runnable } = ctx.detonation;
      if (!CONTAINER_ID.test(id)) throw new Error('The detonate container id is not a 64-hex id.');
      const dir = join(runscLogRoot, id);
      let parsed;
      try {
        parsed = await parseTraceDir(dir, { now: ctx.clock() });
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
      if (runnable && !parsed.sampleStarted) throw new Error('The sample did not start in the sandbox.');
      if (parsed.pidsLimit && record.exit.reason === null) record.exit.reason = 'pids-limit';
      const at = ctx.clock().toISOString();
      const limits = [
        ...(record.exit.reason === 'oom' ? [{ source: 'limits', kind: 'oom', detail: 'The sample was killed for using more than 512 MB.', at }] : []),
        ...(record.exit.reason === 'time' ? [{ source: 'limits', kind: 'time', detail: 'The sample was stopped at the wall-clock limit.', at }] : []),
        ...(parsed.pidsLimit ? [{ source: 'limits', kind: 'pids', detail: 'The sample hit the process limit.', at, crash: parsed.sandboxCrash }] : []),
        ...(parsed.truncated ? [{ source: 'trace', kind: 'emulation-stopped', reason: 'trace-over-20-MB', detail: 'The syscall trace passed 20 MB and was cut.', at }] : []),
      ];
      return [...parsed.items, ...limits];
    },

    /** Runs the collector against the stopped sample's home volume. It prints diff.json to stdout: a tmpfs /out cannot be read after the container stops. */
    async collect(ctx) {
      const result = await run(ctx, 'collect', { wallClockMs: COLLECT_WALL_MS, command: ['--out', '/dev/stdout', '--sample-sha256', ctx.sampleSha256] });
      const record = receiptRecord(result);
      if (result.code !== 0 || result.timedOut || result.truncated) throw new Error('The file-diff collector failed.');
      const diff = JSON.parse(result.stdout);
      ctx.diff = diff;
      const at = ctx.clock().toISOString();
      const evidence = diff.items.map((item, index) => ({ ...item, id: `ev-diff-${index + 1}`, at }));
      if (!ctx.detonation.runnable && ctx.typed.path !== 'inspect') {
        evidence.push({ source: 'identify', kind: 'unsupported-type', detail: 'This type is not run in M1 (py, sh and node only).', at, detectedType: ctx.typed.detectedType });
      }
      if (diff.truncated) evidence.push({ source: 'diff', kind: 'emulation-stopped', reason: 'diff-truncated', detail: 'The file diff was cut.', at });
      const items = diff.items.slice(0, DIFF_SUMMARY_ITEMS).map(({ kind, path, to }) => ({ kind, path, to }));
      return { containers: [record], evidence, diffSummary: { counts: diff.counts, truncated: diff.truncated, items } };
    },

    /**
     * One analysing attempt: the model's script runs in an `analyse` container with the four /in files written under their
     * fixed names. /out is a tmpfs that is unreadable after the stop, so the harness returns the files it holds on stdout.
     */
    async runScript(code, ctx) {
      const files = { 'evidence.json': JSON.stringify(ctx.evidence), 'diff.json': JSON.stringify(ctx.diff ?? { items: [] }), 'static.json': JSON.stringify(ctx.staticResults ?? {}), 'script.py': code };
      for (const [name, data] of Object.entries(files)) await writeFile(join(ctx.jobDir, name), data, { mode: 0o644 });
      ctx.analyseAttempts = (ctx.analyseAttempts ?? 0) + 1;
      const result = await run(ctx, 'analyse', { attempt: ctx.analyseAttempts, wallClockMs: ANALYSE_WALL_MS, outputCapBytes: ARTIFACT_STDOUT_BYTES, command: [] });
      ctx.containers.push(receiptRecord(result));
      return {
        exitCode: result.timedOut ? 124 : result.code,
        stderr: result.timedOut ? `${result.stderr}\nThe script ran longer than 30 seconds.` : result.stderr,
        artifacts: result.timedOut ? {} : parseArtifacts(result.stdout),
      };
    },
  };
}
