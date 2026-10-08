// Detonation containers (docs/SPEC.md 6.3, 7.1-7.4): docker arguments, wall-clock run, isolation check,
// exit classification, teardown-and-confirm and the reaper. Every docker call goes through an injectable
// `docker(args, {timeoutMs, maxOutput}) -> {code, stdout, stderr, timedOut, truncated}` so tests need no Docker.
import { spawn } from 'node:child_process';
import { readdir, rm, stat } from 'node:fs/promises';
import { posix, win32 } from 'node:path';

export const ROLES = Object.freeze(['detonate', 'collect', 'analyse']);
export const OUTPUT_CAP_BYTES = 64 * 1024;
export const REAP_MAX_AGE_MS = 5 * 60_000;
// Where `runsc-trace` writes one debug-log directory per container, named by the full container id (daemon.json, docs/SPEC.md 6.4).
export const RUNSC_LOG_ROOT = '/var/log/runsc';
const CONTAINER_ID = /^[0-9a-f]{64}$/;
export const EXIT_REASONS = Object.freeze(['time', 'oom', 'pids-limit']);
export const LIMITS = Object.freeze({ memoryBytes: 512 * 1024 * 1024, pidsLimit: 512, nproc: 128, nanoCpus: 1_000_000_000, user: '10001:10001' });
// gVisor ignores the pids cap for processes inside the sandbox and crashes when it is tight. The real process cap is the nproc ulimit;
// `--pids-limit` guards the sentry's host threads and stays at least 4 x nproc (docs/evidence/gvisor-wsl/PIDS-AND-WINE.md A).
export const JOB_LABEL = 'detonation-ocean.job';
export const ROLE_LABEL = 'detonation-ocean.role';
export const ROLE_RUNTIME = Object.freeze({ detonate: 'runsc-trace', collect: 'runsc', analyse: 'runsc' });
const KILL_GRACE_MS = 10_000;
const JOB_ID_RE = /^[a-z0-9-]{1,48}$/;
const SECRET_NAME_RE = /VULTR_|KEY|TOKEN|SECRET/;
// Variables the python base image sets that match SECRET_NAME_RE but hold no secret. GPG_KEY is the public 40-hex release-signing
// fingerprint, or empty in our images (Dockerfile ENV cannot unset it, only blank it, and the name still matches).
const PUBLIC_IMAGE_VARS = [(name, value) => name === 'GPG_KEY' && /^(?:[0-9A-F]{40})?$/.test(value)];
const NO_NEW_PRIVILEGES = ['no-new-privileges:true', 'no-new-privileges=true', 'no-new-privileges'];
// The only host files a container may see, always `<jobDir>/<name>` (6.3).
const JOB_FILES = { sample: 'sample.bin', manifest: 'seed-manifest.json', evidence: 'evidence.json', diff: 'diff.json', static: 'static.json', script: 'script.py' };
const ROLE_BINDS = {
  detonate: [['sample', '/in/sample']],
  collect: [['manifest', '/in/seed-manifest.json']],
  analyse: [['evidence', '/in/evidence.json'], ['diff', '/in/diff.json'], ['static', '/in/static.json'], ['script', '/in/script.py']],
};

const checkJobId = jobId => {
  if (!JOB_ID_RE.test(jobId ?? '')) throw new Error('jobId must match [a-z0-9-]{1,48}.');
  return jobId;
};
const checkRole = role => {
  if (!ROLES.includes(role)) throw new Error(`role must be one of: ${ROLES.join(', ')}.`);
  return role;
};
const checkCounter = (name, value, min) => {
  if (!Number.isSafeInteger(value) || value < min) throw new Error(`${name} must be an integer of at least ${min}.`);
  return value;
};

/**
 * Path module for `jobDir` (Windows drive paths only occur in local tests) after checking it is exactly
 * `<dataDir>/jobs/<jobId>`: absolute, already normalised (no `..`, no trailing slash) and not the root, the Docker
 * socket directory or the controller data directory itself.
 */
function checkJobDir(jobDir, jobId) {
  const fs = typeof jobDir === 'string' && /^[A-Za-z]:[\\/]/.test(jobDir) ? win32 : posix;
  if (typeof jobDir !== 'string' || !fs.isAbsolute(jobDir) || fs.normalize(jobDir) !== jobDir || /[\\/]$/.test(jobDir) || /[,\n\0]|docker\.sock/.test(jobDir)
    || fs.basename(jobDir) !== checkJobId(jobId) || fs.basename(fs.dirname(jobDir)) !== 'jobs') {
    throw new Error('jobDir must be the absolute, normalised <dataDir>/jobs/<jobId> directory.');
  }
  return fs;
}

/** `do-<jobId>-<role>-i<item>-a<attempt>`: unique per child item and retry. */
export const containerName = (jobId, role, itemIndex = 0, attempt = 1) =>
  `do-${checkJobId(jobId)}-${checkRole(role)}-i${checkCounter('itemIndex', itemIndex, 0)}-a${checkCounter('attempt', attempt, 1)}`;
export const homeVolumeName = jobId => `do-${checkJobId(jobId)}-home`;

/** Environment a container may see: nothing but this allowlist (7.2). */
export const allowedEnv = (itemIndex = 0) => ({
  HOME: '/home/dana', USER: 'dana', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', DETONATION_SANDBOX: '1', JOB_ITEM: String(checkCounter('itemIndex', itemIndex, 0)),
});

export const tmpfsFor = role => ({
  '/tmp': 'rw,nosuid,nodev,size=64m',
  ...(checkRole(role) === 'detonate' ? {} : { '/out': 'rw,nosuid,nodev,noexec,size=8m' }),
});

/** Bind and volume mounts per role (6.3). Every bind source is `<jobDir>/<fixed name>`; callers cannot name a host path. */
export function mountsFor(jobId, role, jobDir) {
  const fs = checkJobDir(jobDir, jobId);
  const home = homeVolumeName(jobId);
  const binds = ROLE_BINDS[checkRole(role)].map(([key, target]) => ({ type: 'bind', source: fs.join(jobDir, JOB_FILES[key]), target, readOnly: true }));
  if (role === 'detonate') return [...binds, { type: 'volume', source: home, target: '/home/dana', readOnly: false }];
  if (role === 'collect') return [{ type: 'volume', source: home, target: '/home/dana', readOnly: true }, ...binds];
  return binds;
}

/** `docker volume create` arguments: the label lets teardown and the reaper find the home volume. */
export const homeVolumeCreateArgs = jobId => ['volume', 'create', '--label', `${JOB_LABEL}=${checkJobId(jobId)}`, homeVolumeName(jobId)];

/** `docker create` arguments for one container. Every isolation flag of 6.3 lives here so a test can pin them. */
export function buildContainerArgs({ jobId, role, image, jobDir, itemIndex = 0, attempt = 1, command = [] }) {
  if (typeof image !== 'string' || !image || image.startsWith('-')) throw new Error('image must be a non-empty image reference.');
  const mounts = mountsFor(jobId, role, jobDir).flatMap(({ type, source, target, readOnly }) =>
    ['--mount', `type=${type},src=${source},dst=${target}${readOnly ? ',readonly' : ''}`]);
  return [
    'create', '--pull', 'never', '--name', containerName(jobId, role, itemIndex, attempt),
    '--runtime', ROLE_RUNTIME[role],
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges:true',
    '--user', LIMITS.user,
    '--ulimit', `nproc=${LIMITS.nproc}:${LIMITS.nproc}`,
    '--pids-limit', String(LIMITS.pidsLimit),
    '--memory', '512m', '--memory-swap', '512m',
    '--cpus', '1',
    '--log-driver', 'none',
    ...Object.entries(tmpfsFor(role)).flatMap(([path, options]) => ['--tmpfs', `${path}:${options}`]),
    '--env-file', '/dev/null',
    ...Object.entries(allowedEnv(itemIndex)).flatMap(([name, value]) => ['--env', `${name}=${value}`]),
    '--label', `${JOB_LABEL}=${jobId}`, '--label', `${ROLE_LABEL}=${role}`,
    '--stop-timeout', '1',
    ...mounts,
    image, ...command,
  ];
}

/** The only environment the Docker child process gets (7.2). */
export const dockerEnv = source => Object.fromEntries(['PATH', 'HOME', 'DOCKER_HOST'].filter(key => source[key] !== undefined).map(key => [key, source[key]]));

/** Keeps at most `cap` bytes, cutting at a UTF-8 character boundary. */
export function capBytes(text, cap = OUTPUT_CAP_BYTES) {
  const buffer = Buffer.from(text);
  if (buffer.length <= cap) return { text, truncated: false };
  let end = cap;
  while (end > 0 && (buffer[end] & 0xc0) === 0x80) end -= 1;
  return { text: buffer.subarray(0, end).toString('utf8'), truncated: true };
}

/** Real executor: spawns the docker CLI and keeps at most `maxOutput` bytes of each stream. */
export function dockerExec(args, { timeoutMs = 15_000, maxOutput = OUTPUT_CAP_BYTES } = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn('docker', args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: dockerEnv(process.env) });
    } catch (cause) {
      reject(new Error('docker CLI unavailable', { cause }));
      return;
    }
    const streams = { stdout: [], stderr: [] };
    const sizes = { stdout: 0, stderr: 0 };
    let truncated = false;
    let timedOut = false;
    const keep = name => chunk => {
      const room = maxOutput - sizes[name];
      if (chunk.length > room) truncated = true;
      if (room > 0) { streams[name].push(chunk.subarray(0, room)); sizes[name] += Math.min(room, chunk.length); }
    };
    child.stdout.on('data', keep('stdout'));
    child.stderr.on('data', keep('stderr'));
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('error', cause => { clearTimeout(timer); reject(new Error('docker CLI unavailable', { cause })); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({
        code: timedOut ? 124 : code ?? 1, timedOut, truncated,
        stdout: Buffer.concat(streams.stdout).toString('utf8'), stderr: Buffer.concat(streams.stderr).toString('utf8'),
      });
    });
  });
}

const tryDocker = (docker, args, options) => docker(args, options).catch(error => ({ code: 1, stdout: '', stderr: error.message }));
const lines = result => result.stdout.split('\n').map(line => line.trim()).filter(Boolean);
const brief = result => result.stderr.trim().slice(0, 200);

/** `docker rm -f -v` for one of this job's containers. `removed` is false when docker refused. */
export async function removeContainer(jobId, name, { docker = dockerExec } = {}) {
  if (typeof name !== 'string' || !name.startsWith(`do-${checkJobId(jobId)}-`) || !/^do-[a-z0-9-]+$/.test(name)) throw new Error('name must be a container name of this job.');
  const result = await tryDocker(docker, ['rm', '-f', '-v', name]);
  return { removed: result.code === 0, error: result.code === 0 ? null : brief(result) };
}

const isStopped = async (docker, name) => {
  const state = await tryDocker(docker, ['container', 'inspect', '--format', '{{.State.Running}}', name]);
  return state.code === 0 ? state.stdout.trim() === 'false' : /no such container/i.test(state.stderr);
};

/** `docker kill`, then `docker rm -f -v` if the container still runs; throws unless it is confirmed stopped or gone. */
async function stopContainer(docker, name) {
  await tryDocker(docker, ['kill', name]);
  if (await isStopped(docker, name)) return;
  await tryDocker(docker, ['rm', '-f', '-v', name]);
  if (!(await isStopped(docker, name))) throw new Error(`Container ${name} was not confirmed stopped.`);
}

/**
 * Run one container: `docker create` → inspect → `verifyIsolation` → `docker start -a` under a wall-clock timer.
 * A container that fails creation or verification is removed and never started. When the timer fires the run waits for
 * `docker kill` (then `rm -f -v`) and a confirmed stop, or throws. Output is capped at 64 KB. The container is left in
 * place for `classifyExit`; `teardown` removes it. `secrets` are values that must not appear in its environment.
 * `outputCapBytes` raises the 64 KB stdout cap for a container whose stdout is a result channel (the analyse harness).
 */
export async function runContainer({ docker = dockerExec, wallClockMs, secrets = [], outputCapBytes = OUTPUT_CAP_BYTES, ...spec }) {
  if (!(wallClockMs > 0)) throw new Error('wallClockMs must be positive.');
  const name = containerName(spec.jobId, spec.role, spec.itemIndex, spec.attempt);
  const discard = async reason => {
    const { removed } = await removeContainer(spec.jobId, name, { docker });
    throw new Error(`${reason}${removed ? '' : ' (container could not be removed)'}`);
  };
  const created = await tryDocker(docker, buildContainerArgs(spec));
  if (created.code !== 0) await discard(`docker create failed: ${brief(created)}`);
  const before = await tryDocker(docker, ['container', 'inspect', name]);
  if (before.code !== 0) await discard(`docker inspect failed: ${brief(before)}`);
  let isolation;
  try {
    isolation = verifyIsolation(before.stdout, { ...spec, secrets });
  } catch (error) {
    await discard(error.message);
  }

  let timedOut = false;
  let stopping;
  const stop = () => (stopping ??= stopContainer(docker, name));
  const timer = setTimeout(() => { timedOut = true; stop().catch(() => {}); }, wallClockMs);
  let result;
  try {
    result = await docker(['start', '-a', name], { timeoutMs: wallClockMs + KILL_GRACE_MS, maxOutput: outputCapBytes });
  } finally {
    clearTimeout(timer);
  }
  if (timedOut || result.timedOut) { timedOut = true; await stop(); }
  const stdout = capBytes(result.stdout, outputCapBytes);
  const stderr = capBytes(result.stderr);
  const inspected = await tryDocker(docker, ['container', 'inspect', name]);
  return {
    name, code: result.code, timedOut, isolation,
    stdout: stdout.text, stderr: stderr.text, truncated: stdout.truncated || stderr.truncated || Boolean(result.truncated),
    inspectJson: inspected.code === 0 ? inspected.stdout : null,
  };
}

const sameOptions = (a = '', b = '') => a.split(',').sort().join() === b.split(',').sort().join();
const isEmpty = value => value == null || (Array.isArray(value) ? value.length === 0 : Object.keys(value).length === 0);
// Exactly one ulimit: nproc with soft = hard = LIMITS.nproc.
const isNprocOnly = ulimits => Array.isArray(ulimits) && ulimits.length === 1 && ulimits[0].Name === 'nproc' && ulimits[0].Soft === LIMITS.nproc && ulimits[0].Hard === LIMITS.nproc;
const joinsOtherNamespace = mode => /^(host|container:)/.test(mode ?? '');

/**
 * Throws unless the container shows every flag of 6.3, the role's runtime and mount list (derived from `jobDir`, never
 * from the caller), nothing extra (devices, binds, host namespaces, other security options) and no secret in its
 * environment. `secrets` are values that must not appear in any variable. The exit code is not checked: a killed
 * sample is classified by `classifyExit`.
 */
export function verifyIsolation(inspectJson, { jobId, role, jobDir, itemIndex = 0, attempt = 1, secrets = [] }) {
  const container = JSON.parse(inspectJson)?.[0];
  const host = container?.HostConfig ?? {};
  const networks = Object.keys(container?.NetworkSettings?.Networks ?? {});
  const labels = container?.Config?.Labels ?? {};
  const expectedMounts = mountsFor(jobId, role, jobDir);
  const wantTmpfs = Object.entries(tmpfsFor(role));
  const gotTmpfs = host.Tmpfs ?? {};
  const mounts = (container?.Mounts ?? []).filter(mount => mount.Type !== 'tmpfs');
  const configMounts = Array.isArray(host.Mounts) ? host.Mounts.filter(mount => mount.Type !== 'tmpfs') : null;
  const strayTmpfs = [...(container?.Mounts ?? []).filter(mount => mount.Type === 'tmpfs').map(mount => mount.Destination),
    ...(host.Mounts ?? []).filter(mount => mount.Type === 'tmpfs').map(mount => mount.Target)].some(path => !(path in gotTmpfs));
  const secretValues = secrets.filter(Boolean);
  const secretEnv = (container?.Config?.Env ?? []).filter(entry => {
    const [name, ...rest] = entry.split('=');
    return (SECRET_NAME_RE.test(name.toUpperCase()) && !PUBLIC_IMAGE_VARS.some(known => known(name, rest.join('=')))) || secretValues.some(secret => entry.includes(secret));
  });
  const problems = [];
  if (container?.Name !== `/${containerName(jobId, role, itemIndex, attempt)}`) problems.push('name');
  if (host.Runtime !== ROLE_RUNTIME[role]) problems.push('runtime');
  if (host.NetworkMode !== 'none') problems.push('network-mode');
  if (networks.length !== 1 || networks[0] !== 'none') problems.push('networks');
  if (host.ReadonlyRootfs !== true) problems.push('read-only-root');
  if (!Array.isArray(host.CapDrop) || !host.CapDrop.some(cap => String(cap).toUpperCase() === 'ALL')) problems.push('cap-drop');
  if (host.Privileged === true || host.CapAdd?.length) problems.push('privileged');
  if (!Array.isArray(host.SecurityOpt) || host.SecurityOpt.length !== 1 || !NO_NEW_PRIVILEGES.includes(host.SecurityOpt[0])) problems.push('security-opt');
  if (!isEmpty(host.Devices)) problems.push('devices');
  if ([host.PidMode, host.IpcMode, host.UsernsMode].some(joinsOtherNamespace)) problems.push('namespaces');
  if (![host.Binds, host.VolumesFrom, host.Links].every(isEmpty)) problems.push('binds');
  if (host.LogConfig?.Type !== 'none') problems.push('log-driver');
  if (container?.Config?.User !== LIMITS.user) problems.push('user');
  if (host.PidsLimit !== LIMITS.pidsLimit) problems.push('pids-limit');
  if (!isNprocOnly(host.Ulimits)) problems.push('nproc');
  if (host.Memory !== LIMITS.memoryBytes) problems.push('memory');
  if (host.MemorySwap !== LIMITS.memoryBytes) problems.push('memory-swap');
  if (host.NanoCpus !== LIMITS.nanoCpus) problems.push('nano-cpus');
  if (Object.keys(gotTmpfs).length !== wantTmpfs.length || !wantTmpfs.every(([path, options]) => path in gotTmpfs && sameOptions(gotTmpfs[path], options)) || strayTmpfs) problems.push('tmpfs');
  if (mounts.length !== expectedMounts.length || !expectedMounts.every(want => mounts.some(got =>
    got.Destination === want.target && got.Type === want.type && (want.type === 'volume' ? got.Name : got.Source) === want.source && got.RW === !want.readOnly))
    || !configMounts || configMounts.length !== expectedMounts.length || !expectedMounts.every(want => configMounts.some(got =>
      got.Target === want.target && got.Type === want.type && got.Source === want.source && Boolean(got.ReadOnly) === want.readOnly))) problems.push('mounts');
  if (labels[JOB_LABEL] !== jobId || labels[ROLE_LABEL] !== role) problems.push('labels');
  if (container?.Config?.StopTimeout !== 1) problems.push('stop-timeout');
  if (secretEnv.length) problems.push('env');
  if (problems.length) throw new Error(`Container isolation check failed: ${problems.join(', ')}.`);
  return {
    role, runtime: host.Runtime, network: host.NetworkMode, readOnlyRoot: host.ReadonlyRootfs, capDrop: host.CapDrop, user: container.Config.User,
    memoryBytes: host.Memory, pidsLimit: host.PidsLimit, nanoCpus: host.NanoCpus, secretEnvVars: 0, createdAt: container.Created,
  };
}

/** `{code, reason}` with reason `oom` (Docker's OOMKilled), `time` (the controller's timer), `pids-limit` (trace flag) or null. */
export function classifyExit(inspectJson, { timedOut = false, pidsLimitHit = false } = {}) {
  const state = JSON.parse(inspectJson)?.[0]?.State ?? {};
  const reason = state.OOMKilled === true ? 'oom' : timedOut ? 'time' : pidsLimitHit ? 'pids-limit' : null;
  return { code: state.ExitCode ?? null, reason };
}

/** Deletes one runsc debug-log directory (`<root>/<container id>`); anything but a 64-hex id is ignored. Returns an error text or null. */
const removeRunscLog = (root, id) => (CONTAINER_ID.test(id)
  ? rm(posix.join(root, id), { recursive: true, force: true }).then(() => null, error => `runsc log ${id.slice(0, 12)}: ${error.code ?? error.name}`)
  : Promise.resolve(null));

/**
 * `tearing_down` container and volume part (7.4): `rm -f -v` each container, delete its runsc log directory (whether or not
 * the trace was parsed), remove each volume, then confirm that `docker ps -a` and `docker volume ls` filtered by the job label
 * are both empty. A log directory that cannot be deleted is reported in `errors` but does not unconfirm the teardown; the
 * reaper retries it.
 */
export async function teardown(jobId, { docker = dockerExec, clock = () => new Date(), runscLogRoot = RUNSC_LOG_ROOT } = {}) {
  const filter = `label=${JOB_LABEL}=${checkJobId(jobId)}`;
  const errors = [];
  const run = async args => {
    const result = await tryDocker(docker, args);
    if (result.code !== 0) errors.push(`docker ${args.slice(0, 2).join(' ')} failed: ${brief(result)}`);
    return result;
  };
  for (const id of lines(await run(['ps', '-a', '-q', '--no-trunc', '--filter', filter]))) {
    if ((await run(['rm', '-f', '-v', id])).code !== 0) continue;
    const problem = await removeRunscLog(runscLogRoot, id);
    if (problem) errors.push(problem);
  }
  for (const name of lines(await run(['volume', 'ls', '-q', '--filter', filter]))) await run(['volume', 'rm', name]);
  const left = [await run(['ps', '-a', '-q', '--filter', filter]), await run(['volume', 'ls', '-q', '--filter', filter])];
  const confirmed = left.every(result => result.code === 0 && result.stdout.trim() === '');
  return { confirmed, removedAt: confirmed ? clock().toISOString() : null, errors };
}

/**
 * Removes labelled containers, then volumes, then runsc log directories older than `maxAgeMs`. Ages come from short `--format`
 * listings (`<id> <created>`); output that hit the 64 KB cap is never trusted, so that sweep removes nothing and reports an
 * error. Items with an unreadable age are kept.
 *
 * Log directories are named by container id. The id lists map them to jobs: a directory is kept while its container still
 * exists WITHOUT the job label (another workload's log), and removed once it is older than `maxAgeMs` otherwise (the
 * container is labelled, or docker no longer knows it, as after a crash between create and teardown). When either id list is
 * unavailable the mapping is gone and every directory older than `maxAgeMs` under the log root is removed.
 */
export async function reap(maxAgeMs = REAP_MAX_AGE_MS, { docker = dockerExec, clock = () => new Date(), runscLogRoot = RUNSC_LOG_ROOT } = {}) {
  const cutoff = clock().getTime() - maxAgeMs;
  const errors = [];
  const removed = { containers: [], volumes: [], logs: [] };
  const sweep = async (listArgs, inspectArgs, remove, into) => {
    const listed = await tryDocker(docker, [...listArgs, '--filter', `label=${JOB_LABEL}`]);
    if (listed.code !== 0 || listed.truncated) { errors.push(`docker ${listArgs[0]} failed${listed.truncated ? ': output truncated' : `: ${brief(listed)}`}`); return; }
    const ids = lines(listed);
    if (!ids.length) return;
    const inspected = await tryDocker(docker, [...inspectArgs, ...ids]);
    if (inspected.truncated) { errors.push(`docker ${inspectArgs[0]} inspect output truncated`); return; }
    if (inspected.code !== 0) errors.push(`docker ${inspectArgs[0]} inspect failed: ${brief(inspected)}`);
    const ages = new Map(lines(inspected).map(line => line.split(/ (.*)/s)));
    for (const id of ids) {
      const created = Date.parse(ages.get(id));
      if (Number.isNaN(created)) { errors.push(`${id}: age unreadable`); continue; }
      if (created > cutoff) continue;
      const result = await tryDocker(docker, [...remove, id]);
      if (result.code === 0) removed[into].push(id);
      else errors.push(`${id}: ${brief(result)}`);
    }
  };
  await sweep(['ps', '-a', '-q', '--no-trunc'], ['container', 'inspect', '--format', '{{.Id}} {{.Created}}'], ['rm', '-f', '-v'], 'containers');
  await sweep(['volume', 'ls', '-q'], ['volume', 'inspect', '--format', '{{.Name}} {{.CreatedAt}}'], ['volume', 'rm'], 'volumes');

  const every = await tryDocker(docker, ['ps', '-a', '-q', '--no-trunc']);
  const labelled = await tryDocker(docker, ['ps', '-a', '-q', '--no-trunc', '--filter', `label=${JOB_LABEL}`]);
  const mapped = [every, labelled].every(result => result.code === 0 && !result.truncated);
  const own = new Set(lines(labelled));
  const foreign = mapped ? new Set(lines(every).filter(id => !own.has(id))) : new Set();
  const entries = await readdir(runscLogRoot, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isDirectory() || foreign.has(entry.name)) continue;
    const dir = posix.join(runscLogRoot, entry.name);
    try {
      if ((await stat(dir)).mtimeMs > cutoff) continue;
      await rm(dir, { recursive: true, force: true });
      removed.logs.push(entry.name);
    } catch (error) {
      errors.push(`runsc log ${entry.name.slice(0, 12)}: ${error.code ?? error.name}`);
    }
  }
  return { removed, errors };
}

/**
 * Seed step (6.2): a short-lived container under the 6.3 flags copies the controller-built seed tree (`<jobDir>/seed`,
 * read-only at /seed) into the home volume. It is not one of ROLES, so it never appears in a receipt; `teardown` removes it by label.
 */
export function buildSeedArgs({ jobId, image, jobDir }) {
  if (typeof image !== 'string' || !image || image.startsWith('-')) throw new Error('image must be a non-empty image reference.');
  const seedDir = checkJobDir(jobDir, jobId).join(jobDir, 'seed');
  return [
    'run', '--rm', '--pull', 'never', '--name', `do-${jobId}-seed`,
    '--runtime', ROLE_RUNTIME.collect,
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges:true',
    '--user', LIMITS.user,
    '--ulimit', `nproc=${LIMITS.nproc}:${LIMITS.nproc}`,
    '--pids-limit', String(LIMITS.pidsLimit),
    '--memory', '512m', '--memory-swap', '512m',
    '--cpus', '1',
    '--log-driver', 'none',
    '--tmpfs', `/tmp:${tmpfsFor('detonate')['/tmp']}`,
    '--env-file', '/dev/null',
    ...Object.entries(allowedEnv()).flatMap(([name, value]) => ['--env', `${name}=${value}`]),
    '--label', `${JOB_LABEL}=${jobId}`, '--label', `${ROLE_LABEL}=seed`,
    '--stop-timeout', '1',
    '--mount', `type=bind,src=${seedDir},dst=/seed,readonly`,
    '--mount', `type=volume,src=${homeVolumeName(jobId)},dst=/home/dana`,
    '--entrypoint', 'cp', // the detonate image's entrypoint is the runner, which would reject `cp` as a job kind
    image, '-R', '/seed/.', '/home/dana/',
  ];
}
