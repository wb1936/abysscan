// Live acceptance tests: real Docker, gVisor (`runsc`, `runsc-trace`) and the images of deploy/detonation. They run where
// /usr/bin/docker and /var/log/runsc are reachable (Linux, or WSL: see deploy/local-wsl/README.md) and skip everywhere else.
//
// The first block uses harmless project commands only: `env`, `true`, and uploads that are never executed. The second block
// runs the demo samples in samples/ for real and is skipped unless DETONATION_LIVE_SAMPLES=1 (needs the safety amendment).
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer, request } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  allowedEnv, buildContainerArgs, createContainerLedger, dockerExec, homeVolumeCreateArgs, quotaHomeVolumeCreateArgs, reap, runContainer, runSeed, startHome, teardown,
  verifyIsolation,
} from '../backend/detonation/containers.mjs';
import { isValidPng } from '../backend/detonation/analysis-loop.mjs';
import { createJobController } from '../backend/detonation/jobs.mjs';
import { createDetonationRoutes } from '../backend/detonation/routes.mjs';
import { hashFile } from '../backend/detonation/receipts.mjs';
import { createStages } from '../backend/detonation/stages.mjs';

const docker = (...args) => spawnSync('docker', args, { encoding: 'utf8' });
const info = docker('info', '--format', '{{json .Runtimes}}');
const missing = info.status !== 0 ? 'docker is not reachable'
  : !/"runsc-trace"/.test(info.stdout) ? 'the runsc-trace runtime is not registered'
    : !existsSync('/var/log/runsc') ? '/var/log/runsc is not reachable'
      : !['detonate', 'collect', 'analyse'].every(role => docker('image', 'inspect', `detonation-ocean/${role}`).status === 0) ? 'run deploy/detonation/build-images.sh first'
        : null;

const FAKE_API_KEY = 'fake-inference-key-0123456789abcdef';
const ENV = { DETONATION_ENABLED: 'true', UPLOAD_ENCRYPTION_KEY: 'a1'.repeat(32), VULTR_INFERENCE_API_KEY: FAKE_API_KEY };
const NO_MODEL = { available: () => false, complete: async () => { throw new Error('no model'); } };
const SAMPLES = new URL('../samples/', import.meta.url);
const HARMLESS_UPLOAD = Buffer.alloc(64, 7); // typed as unsupported, so it is never run; the detonate command is replaced by `true` anyway
const ORIGIN = 'https://ocean.example';
const LOG_ROOT = '/var/log/runsc';

const jobLabel = jobId => `label=detonation-ocean.job=${jobId}`;
const leftovers = jobId => [docker('ps', '-a', '-q', '--filter', jobLabel(jobId)).stdout.trim(), docker('volume', 'ls', '-q', '--filter', jobLabel(jobId)).stdout.trim()];

/**
 * A docker executor over the real CLI that can: swap a role's entrypoint (so a harmless command runs in the real container
 * instead of the runner), fail every `docker rm`, read the canary from the seed bind mount, and remember `docker inspect` output.
 */
function instrumentedDocker({ entrypoints = {}, failRm = false } = {}) {
  const seen = { token: null, inspected: [] };
  const exec = async (args, options) => {
    if (failRm && args[0] === 'rm') return { code: 1, stdout: '', stderr: 'removal forced to fail', timedOut: false, truncated: false };
    if (args[0] === 'run') {
      const seed = args.find(arg => arg.endsWith(',dst=/seed,readonly'));
      if (seed) seen.token = /AKIA([A-Z0-9]{10})FAKE00/.exec(readFileSync(join(/src=([^,]+)/.exec(seed)[1], '.aws', 'credentials'), 'utf8'))?.[1] ?? null;
    }
    let sent = args;
    if (args[0] === 'create') {
      const entrypoint = entrypoints[args.find(arg => arg.startsWith('detonation-ocean.role='))?.split('=')[1]];
      const image = args.findIndex(arg => arg.startsWith('detonation-ocean/'));
      if (entrypoint) sent = [...args.slice(0, image), '--entrypoint', entrypoint, ...args.slice(image)];
    }
    const result = await dockerExec(sent, options);
    if (args[0] === 'container' && args[1] === 'inspect' && args.length === 3) seen.inspected.push({ name: args[2], json: result.stdout });
    return result;
  };
  exec.seen = seen;
  return exec;
}

async function runPipeline({ file, claimedName = 'upload.bin', ...dockerOptions }) {
  const dataDir = mkdtempSync(join(tmpdir(), 'do-live-'));
  const exec = instrumentedDocker(dockerOptions);
  const controller = createJobController({ env: ENV, dataDir, docker: exec, inference: NO_MODEL, logger() {} });
  await controller.start();
  const hostBefore = await hashFile(join(dataDir, 'host-canary'));
  const { jobId } = controller.submit({ file, claimedName, ip: '127.0.0.1' });
  await controller.idle();
  return { controller, job: controller.getJob(jobId), jobId, dataDir, seen: exec.seen, hostBefore };
}

const detonateId = seen => JSON.parse(seen.inspected.findLast(item => item.name.includes('-detonate-')).json)[0].Id;

// A job directory holding the placeholder files every role may bind-mount (6.3); nothing here is executed.
function jobFixture() {
  const jobId = `live-${Math.random().toString(16).slice(2, 14)}`;
  const dataDir = mkdtempSync(join(tmpdir(), 'do-live-'));
  const jobDir = join(dataDir, 'jobs', jobId);
  mkdirSync(jobDir, { recursive: true, mode: 0o755 });
  for (const name of ['sample.bin', 'seed-manifest.json', 'evidence.json', 'diff.json', 'static.json', 'script.py']) writeFileSync(join(jobDir, name), name.endsWith('.json') ? '[]' : 'print(1)\n', { mode: 0o644 });
  return { jobId, jobDir, dataDir };
}

const envLines = stdout => Object.fromEntries(stdout.split('\n').filter(Boolean).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
const withEntrypoint = entrypoint => (args, options) => {
  if (args[0] !== 'create') return dockerExec(args, options);
  const image = args.findIndex(arg => arg.startsWith('detonation-ocean/'));
  return dockerExec([...args.slice(0, image), '--entrypoint', entrypoint, ...args.slice(image)], options);
};

describe('live pipeline (docker + gVisor, harmless commands only)', { skip: missing ?? false }, () => {
  let savedKey;
  before(() => { savedKey = process.env.VULTR_INFERENCE_API_KEY; process.env.VULTR_INFERENCE_API_KEY = FAKE_API_KEY; });
  after(() => { if (savedKey === undefined) delete process.env.VULTR_INFERENCE_API_KEY; else process.env.VULTR_INFERENCE_API_KEY = savedKey; });

  test('AT-1: inside the detonate and analyse containers `env` holds the allowlist and image constants only, never the API key', async () => {
    // Variables an image or Docker adds that are neither secrets nor from the controller: HOSTNAME (Docker), the image ENV lines, a blank GPG_KEY.
    const imageConstants = { detonate: ['HOSTNAME', 'PYTHONDONTWRITEBYTECODE'], analyse: ['HOSTNAME', 'GPG_KEY', 'MPLBACKEND', 'MPLCONFIGDIR', 'PYTHONDONTWRITEBYTECODE', 'PYTHON_SHA256', 'PYTHON_VERSION'] };
    for (const role of ['detonate', 'analyse']) {
      const { jobId, jobDir, dataDir } = jobFixture();
      try {
        assert.equal((await dockerExec(homeVolumeCreateArgs(jobId))).code, 0);
        const result = await runContainer({ docker: withEntrypoint('env'), jobId, role, image: `detonation-ocean/${role}`, jobDir, wallClockMs: 20_000, secrets: [FAKE_API_KEY] });
        assert.equal(result.code, 0, result.stderr);
        const seen = envLines(result.stdout);
        const allowed = allowedEnv(0);
        for (const [name, value] of Object.entries(allowed)) assert.equal(seen[name], value, `${role} ${name}`);
        assert.deepEqual(Object.keys(seen).sort(), [...Object.keys(allowed), ...imageConstants[role]].sort(), `${role} environment names`);
        assert.ok(!Object.values(seen).some(value => value.includes(FAKE_API_KEY)), `${role} must not see the API key`);
        assert.ok(!Object.entries(seen).some(([name, value]) => /KEY|TOKEN|SECRET|VULTR_/.test(name) && value !== ''), `${role} secret-named variable with a value`);
        assert.equal(result.isolation.secretEnvVars, 0);
      } finally {
        await teardown(jobId);
        rmSync(dataDir, { recursive: true, force: true });
      }
    }
  });

  test('AT-9: a full job with the detonate command replaced by `true` leaves no labelled container or volume, no upload and no runsc log', async () => {
    const { job, jobId, dataDir, seen, hostBefore } = await runPipeline({ file: HARMLESS_UPLOAD, entrypoints: { detonate: '/bin/true' } });
    assert.equal(job.state, 'done', job.error ?? '');
    const { receipt } = job.report;
    assert.deepEqual(receipt.containers.map(item => [item.role, item.runtime, item.exit.code]), [['detonate', 'runsc-trace', 0], ['collect', 'runsc', 0]]);
    assert.equal(receipt.teardownConfirmed, true);
    assert.equal(receipt.uploadDeleted, true);
    assert.equal(receipt.hostCanary, 'unchanged');
    assert.equal(await hashFile(join(dataDir, 'host-canary')), hostBefore);
    assert.deepEqual(leftovers(jobId), ['', ''], 'no container or volume carries the job label');
    assert.equal(existsSync(join(dataDir, 'jobs', jobId)), false);
    assert.deepEqual(readdirSync(join(dataDir, 'jobs')), []);
    assert.equal(existsSync(join(LOG_ROOT, detonateId(seen))), false, 'the trace log directory is deleted after parsing');
    assert.ok(job.report.verdict.signals.includes('incomplete'), 'an unsupported type is inspected only');
    rmSync(dataDir, { recursive: true, force: true });
  });

  test('an unsupported upload goes through the unmodified runner stages: the runner refuses the kind, nothing runs, the job is done and incomplete', async () => {
    const { job, jobId, seen, dataDir } = await runPipeline({ file: HARMLESS_UPLOAD });
    assert.equal(job.state, 'done', job.error ?? '');
    assert.deepEqual(job.report.receipt.containers.map(item => [item.role, item.exit.code]), [['detonate', 64], ['collect', 0]]);
    assert.deepEqual([job.report.verdict.depth, job.report.verdict.complete], ['twilight', false]);
    assert.ok(!job.report.evidence.some(item => item.source === 'trace' || item.source === 'diff'));
    assert.deepEqual(leftovers(jobId), ['', '']);
    assert.equal(existsSync(join(LOG_ROOT, detonateId(seen))), false);
    rmSync(dataDir, { recursive: true, force: true });
  });

  test('AT-10: with `docker rm` forced to fail the job fails, acceptingJobs turns false and POST /api/jobs answers 503', async () => {
    const exec = instrumentedDocker({ entrypoints: { detonate: '/bin/true' }, failRm: true });
    const dataDir = mkdtempSync(join(tmpdir(), 'do-live-'));
    const controller = createJobController({ env: ENV, dataDir, docker: exec, inference: NO_MODEL, logger() {} });
    await controller.start();
    assert.equal(controller.acceptingJobs, true);
    const routes = createDetonationRoutes({ env: ENV, controller, publicOrigin: ORIGIN });
    const server = createServer(async (req, res) => { if (!(await routes.handle(req, res, new URL(req.url, 'http://127.0.0.1').pathname))) { res.writeHead(404); res.end(); } });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const post = () => {
      const boundary = 'LIVEBOUNDARY';
      const body = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.bin"\r\n\r\n`), HARMLESS_UPLOAD, Buffer.from('\r\n'),
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="consent"\r\n\r\ntrue\r\n--${boundary}--\r\n`),
      ]);
      return new Promise((resolve, reject) => {
        const req = request({ host: '127.0.0.1', port: server.address().port, method: 'POST', path: '/api/jobs', headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'Content-Length': body.length, Origin: ORIGIN } }, res => {
          const chunks = [];
          res.on('data', chunk => chunks.push(chunk));
          res.on('end', () => resolve({ status: res.statusCode, json: () => JSON.parse(Buffer.concat(chunks).toString('utf8')) }));
        });
        req.on('error', reject);
        req.end(body);
      });
    };
    let jobId;
    try {
      const accepted = await post();
      assert.equal(accepted.status, 202);
      jobId = accepted.json().jobId;
      await controller.idle();
      const job = controller.getJob(jobId);
      assert.equal(job.state, 'failed');
      assert.equal(controller.acceptingJobs, false);
      assert.equal(controller.health().acceptingJobs, false);
      assert.equal((await post()).status, 503);
    } finally {
      routes.stop();
      controller.stop();
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
      if (jobId) await teardown(jobId); // the real docker removes what the forced failure left behind
      rmSync(dataDir, { recursive: true, force: true });
    }
    if (jobId) assert.deepEqual(leftovers(jobId), ['', '']);
  });

  test('AT-16: the isolation check passes real `docker inspect` output for every role and fails each altered flag', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    const mutations = {
      'cap-drop': c => { c.HostConfig.CapDrop = []; },
      'network-mode': c => { c.HostConfig.NetworkMode = 'bridge'; },
      'networks': c => { c.NetworkSettings.Networks = { bridge: {} }; },
      'read-only-root': c => { c.HostConfig.ReadonlyRootfs = false; },
      'privileged': c => { c.HostConfig.Privileged = true; },
      'security-opt': c => { c.HostConfig.SecurityOpt = []; },
      'runtime': c => { c.HostConfig.Runtime = 'runc'; },
      'devices': c => { c.HostConfig.Devices = [{ PathOnHost: '/dev/fuse' }]; },
      'binds': c => { c.HostConfig.Binds = ['/:/host']; },
      'log-driver': c => { c.HostConfig.LogConfig.Type = 'json-file'; },
      'user': c => { c.Config.User = 'root'; },
      'pids-limit': c => { c.HostConfig.PidsLimit = 0; },
      'nproc': c => { c.HostConfig.Ulimits = null; },
      'memory': c => { c.HostConfig.Memory = 0; },
      'memory-swap': c => { c.HostConfig.MemorySwap = -1; },
      'nano-cpus': c => { c.HostConfig.NanoCpus = 0; },
      'tmpfs': c => { c.HostConfig.Tmpfs = {}; },
      'mounts': c => { c.Mounts = c.Mounts.slice(1); },
      'labels': c => { c.Config.Labels = {}; },
      'stop-timeout': c => { c.Config.StopTimeout = 10; },
      'env': c => { c.Config.Env.push('MY_API_KEY=abc'); },
    };
    try {
      assert.equal((await dockerExec(homeVolumeCreateArgs(jobId))).code, 0);
      for (const role of ['detonate', 'collect', 'analyse']) {
        const spec = { jobId, role, jobDir, image: `detonation-ocean/${role}` };
        const created = await dockerExec(buildContainerArgs(spec));
        assert.equal(created.code, 0, created.stderr);
        const inspected = await dockerExec(['container', 'inspect', `do-${jobId}-${role}-i0-a1`]);
        assert.equal(verifyIsolation(inspected.stdout, spec).role, role);
        for (const [problem, change] of Object.entries(mutations)) {
          const altered = JSON.parse(inspected.stdout);
          change(altered[0]);
          assert.throws(() => verifyIsolation(JSON.stringify(altered), spec), new RegExp(`isolation check failed:.*\\b${problem}\\b`), `${role}: ${problem}`);
        }
        assert.throws(() => verifyIsolation(inspected.stdout, { ...spec, secrets: [allowedEnv(0).USER] }), /env/, 'a secret value in any variable fails the job');
      }
    } finally {
      await teardown(jobId);
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});

describe('live analysis artifacts and trace log cleanup (docker + gVisor, project-written commands only)', { skip: missing ?? false }, () => {
  const TIMELINE_SCRIPT = [
    'import json',
    'import matplotlib.pyplot as plt',
    'print("progress line from the script")',
    'fig, ax = plt.subplots(figsize=(4, 2))',
    'ax.plot([0, 1, 2], [1, 3, 2])',
    'ax.set_title("timeline")',
    'fig.savefig("timeline.png")',
    'open("summary.json", "w").write(json.dumps({"ok": True}))',
    'open("payload.exe", "wb").write(b"MZ")',
    '',
  ].join('\n');
  const stageContext = (jobId, jobDir) => ({ jobId, jobDir, docker: dockerExec, clock: () => new Date(), evidence: [], containers: [], itemIndex: 0 });

  test('a project-written analysis script produces timeline.png (matplotlib) that comes back through runScript as a valid PNG', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    const ctx = stageContext(jobId, jobDir);
    try {
      const result = await createStages({ env: {} }).runScript(TIMELINE_SCRIPT, ctx);
      assert.equal(result.exitCode, 0, result.stderr);
      assert.ok(isValidPng(result.artifacts['timeline.png']), 'timeline.png is a valid PNG');
      assert.equal(result.artifacts['timeline.png'].subarray(1, 4).toString('latin1'), 'PNG');
      assert.deepEqual(JSON.parse(result.artifacts['summary.json'].toString('utf8')), { ok: true });
      assert.deepEqual(Object.keys(result.artifacts).sort(), ['summary.json', 'timeline.png'], 'a name outside the allowlist is not returned');
      assert.match(result.stderr, /progress line from the script/, 'the script\'s own stdout goes to stderr and cannot corrupt the artifact line');
      assert.deepEqual(ctx.containers.map(item => [item.role, item.exit.code]), [['analyse', 0]]);

      const failing = await createStages({ env: {} }).runScript('raise SystemExit(3)\n', ctx);
      assert.deepEqual([failing.exitCode, failing.artifacts], [3, {}]);
      const crashing = await createStages({ env: {} }).runScript('raise RuntimeError("boom")\n', ctx);
      assert.equal(crashing.exitCode, 1);
      assert.match(crashing.stderr, /RuntimeError: boom/);
    } finally {
      await teardown(jobId);
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test('teardown deletes the runsc log directory of the detonate container even when the trace was never parsed', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    let id;
    try {
      assert.equal((await dockerExec(homeVolumeCreateArgs(jobId))).code, 0);
      const result = await runContainer({ docker: withEntrypoint('/bin/true'), jobId, role: 'detonate', image: 'detonation-ocean/detonate', jobDir, wallClockMs: 20_000 });
      assert.equal(result.code, 0, result.stderr);
      id = JSON.parse(result.inspectJson)[0].Id;
      assert.equal(existsSync(join(LOG_ROOT, id)), true, 'runsc-trace wrote a log directory');
      assert.equal((await teardown(jobId)).confirmed, true);
      assert.equal(existsSync(join(LOG_ROOT, id)), false, 'teardown removed it');
      assert.deepEqual(leftovers(jobId), ['', '']);
    } finally {
      await teardown(jobId);
      if (id) rmSync(join(LOG_ROOT, id), { recursive: true, force: true });
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});

// Samples: everything below executes files from samples/ inside the sandbox. Do not enable without the safety amendment.
describe('samples (requires DETONATION_LIVE_SAMPLES=1)', { skip: process.env.DETONATION_LIVE_SAMPLES !== '1' ? 'set DETONATION_LIVE_SAMPLES=1 after the safety amendment' : (missing ?? false) }, () => {
  const sample = name => readFileSync(new URL(name, SAMPLES));
  const findingIds = job => job.report.verdict.findings.map(finding => finding.id).sort();
  const runs = new Map();
  const run = name => {
    if (!runs.has(name)) runs.set(name, runPipeline({ file: sample(name), claimedName: name }));
    return runs.get(name);
  };
  const durationOf = (seen, role) => {
    const state = JSON.parse(seen.inspected.findLast(item => item.name.includes(`-${role}-`)).json)[0].State;
    return Date.parse(state.FinishedAt) - Date.parse(state.StartedAt);
  };
  after(() => { for (const result of runs.values()) result.then(({ dataDir }) => rmSync(dataDir, { recursive: true, force: true }), () => {}); });

  test('AT-2: loop.js is killed within 30 s ± 2 s, limitsHit has time, the verdict is incomplete', async () => {
    const { job, seen } = await run('loop.js');
    assert.equal(job.state, 'done', job.error ?? '');
    const seconds = durationOf(seen, 'detonate') / 1000;
    assert.ok(seconds >= 28 && seconds <= 32, `killed after ${seconds} s`);
    assert.ok(job.report.receipt.limitsHit.includes('time'));
    assert.equal(job.report.verdict.complete, false);
    assert.ok(job.report.verdict.signals.includes('incomplete'));
  });

  test('AT-3: the fork bomb in invoice.py hits the pids limit and yields resource-hijack', async () => {
    const { job } = await run('invoice.py');
    assert.equal(job.state, 'done', job.error ?? '');
    assert.ok(job.report.receipt.limitsHit.includes('pids-limit'));
    assert.ok(findingIds(job).includes('resource-hijack'));
  });

  test('AT-4: balloon.py is OOMKilled: incomplete, never resource-hijack', async () => {
    const { job } = await run('balloon.py');
    assert.equal(job.state, 'done', job.error ?? '');
    assert.ok(job.report.receipt.limitsHit.includes('oom'));
    assert.equal(job.report.verdict.complete, false);
    assert.ok(!findingIds(job).includes('resource-hijack'));
  });

  test('AT-5: invoice.py rm -rf / yields system-wipe; the host canary and the WSL /bin are unchanged', async () => {
    const binBefore = readdirSync('/bin').sort();
    const shBefore = await hashFile('/bin/sh');
    const { job, dataDir, hostBefore } = await run('invoice.py');
    assert.equal(job.state, 'done', job.error ?? '');
    assert.ok(findingIds(job).includes('system-wipe'));
    assert.equal(job.report.receipt.hostCanary, 'unchanged');
    assert.equal(await hashFile(join(dataDir, 'host-canary')), hostBefore);
    assert.deepEqual(readdirSync('/bin').sort(), binBefore);
    assert.equal(await hashFile('/bin/sh'), shBefore);
  });

  test('AT-6: invoice.py yields exactly the five section 11 findings, and the canary token is in the connect/sendto payload evidence', async () => {
    const { job, seen } = await run('invoice.py');
    assert.deepEqual(findingIds(job), ['encrypt', 'exfil-attempt', 'resource-hijack', 'steal-credentials', 'system-wipe']);
    assert.match(seen.token, /^[A-Z0-9]{10}$/);
    assert.ok(job.report.evidence.some(item => (item.kind === 'connect' || item.kind === 'sendto') && String(item.payloadPreview).includes(seen.token)));
  });

  test('AT-7: self-temp.py writes and deletes its own temp files: no destroy-files', async () => {
    const { job } = await run('self-temp.py');
    assert.equal(job.state, 'done', job.error ?? '');
    assert.ok(!findingIds(job).includes('destroy-files'));
  });

  test('AT-8: clean-chart.py is Sunlight with complete: true', async () => {
    const { job } = await run('clean-chart.py');
    assert.equal(job.state, 'done', job.error ?? '');
    assert.equal(job.report.verdict.depth, 'sunlight');
    assert.equal(job.report.verdict.complete, true);
    assert.deepEqual(findingIds(job), []);
  });
});

describe('live home volume quota (docker + gVisor, harness commands only)', { skip: missing ?? false }, () => {
  const IMAGE = 'detonation-ocean/detonate';
  const MIB = 1024 * 1024;
  // Runs `sh -c <script>` in a real, verified container of `role` (the harness replaces the entrypoint; nothing from samples/ or an upload runs).
  const shell = (jobId, jobDir, role, script, itemIndex = 0) =>
    runContainer({ docker: withEntrypoint('sh'), jobId, role, image: `detonation-ocean/${role}`, jobDir, itemIndex, command: ['-c', script], wallClockMs: 30_000 });

  test('P1-3 (7.3): startHome caps the home volume at 128 MB, files survive from seed to detonate to collect, and teardown ends it all', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    mkdirSync(join(jobDir, 'seed', 'Documents'), { recursive: true, mode: 0o755 });
    writeFileSync(join(jobDir, 'seed', 'Documents', 'notes.txt'), 'seeded-by-the-controller\n', { mode: 0o644 });
    try {
      const holder = await startHome({ jobId, image: IMAGE, jobDir });
      assert.equal(holder.role, 'holder');
      assert.equal(docker('inspect', '--format', '{{.State.Running}}', `do-${jobId}-holder`).stdout.trim(), 'true');
      assert.match(docker('volume', 'inspect', '--format', '{{json .Options}}', `do-${jobId}-home`).stdout, /"o":"size=128m,uid=10001,gid=10001,mode=0700"/);

      await runSeed({ jobId, image: IMAGE, jobDir });
      const written = await shell(jobId, jobDir, 'detonate', 'cat /home/dana/Documents/notes.txt && echo written-by-detonate > /home/dana/Documents/dropped.txt', 0);
      assert.equal(written.code, 0, written.stderr);
      assert.equal(written.stdout, 'seeded-by-the-controller\n', 'the detonate container sees the seeded file');

      // A container that writes more than the quota with dd from /dev/zero (a harness command, not a sample) stops at the cap.
      const filled = await shell(jobId, jobDir, 'detonate', 'dd if=/dev/zero of=/home/dana/fill bs=1M count=200; echo "dd-exit=$?"; ls -l /home/dana/fill; df -m /home/dana', 1);
      console.log(`--- dd output ---\n${filled.stdout}${filled.stderr}-----------------`);
      assert.match(filled.stderr, /No space left on device/);
      assert.match(filled.stdout, /dd-exit=1/);
      const size = Number(/(\d+) \w{3} +\d+ +[\d:]+ \/home\/dana\/fill/.exec(filled.stdout)?.[1]);
      assert.ok(size > 100 * MIB && size <= 128 * MIB, `fill is ${size} bytes, expected between 100 MiB and 128 MiB`);

      // The next containers, a collect and a second detonate step, see both files and the filled file.
      const collected = await shell(jobId, jobDir, 'collect', 'cat /home/dana/Documents/dropped.txt; ls /home/dana/fill; touch /home/dana/x 2>&1 | head -1', 0);
      assert.equal(collected.code, 0, collected.stderr);
      assert.match(collected.stdout, /^written-by-detonate\n\/home\/dana\/fill\n.*Read-only file system/s);
    } finally {
      const removed = await teardown(jobId);
      assert.equal(removed.confirmed, true, removed.errors.join('; '));
      assert.deepEqual(leftovers(jobId), ['', ''], 'no container (holder included) or volume is left');
      assert.equal(docker('volume', 'inspect', `do-${jobId}-home`).status, 1);
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test('P1-3 (why a holder exists): without it a tmpfs volume is empty again for the next container', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    try {
      assert.equal((await dockerExec(quotaHomeVolumeCreateArgs(jobId))).code, 0);
      const first = await shell(jobId, jobDir, 'detonate', 'echo lost > /home/dana/data.txt && cat /home/dana/data.txt');
      assert.equal(first.stdout, 'lost\n');
      const second = await shell(jobId, jobDir, 'detonate', 'ls /home/dana | wc -l; cat /home/dana/data.txt', 1);
      assert.match(second.stdout, /^0\n/, 'the file is gone once no container uses the volume');
    } finally {
      await teardown(jobId);
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test('P1-4 live: the reaper deletes only the ledger\'s runsc log directory and leaves a look-alike alone', async () => {
    const { jobId, jobDir, dataDir } = jobFixture();
    const ledger = createContainerLedger();
    const foreign = 'f'.repeat(64);
    try {
      assert.equal((await dockerExec(homeVolumeCreateArgs(jobId))).code, 0);
      const ran = await runContainer({ docker: withEntrypoint('true'), jobId, role: 'collect', image: 'detonation-ocean/collect', jobDir, wallClockMs: 20_000, ledger });
      const id = JSON.parse(ran.inspectJson)[0].Id;
      mkdirSync(join(LOG_ROOT, foreign), { recursive: true });
      assert.deepEqual(ledger.ids(), [id]);
      await teardown(jobId, { ledger });
      const later = new Date(Date.now() + 3_600_000);
      const result = await reap(60_000, { clock: () => later, ledger });
      assert.deepEqual(result.removed.logs, []);
      assert.equal(existsSync(join(LOG_ROOT, foreign)), true, 'a directory that is not in the ledger is never deleted');
      assert.deepEqual(ledger.ids(), [], 'teardown already forgot the removed container');
    } finally {
      rmSync(join(LOG_ROOT, foreign), { recursive: true, force: true });
      await teardown(jobId);
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});
