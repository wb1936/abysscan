// Detonation containers (docs/SPEC.md 6.3, 7.1-7.4): docker arguments, wall-clock run, isolation check,
// exit classification, teardown-and-confirm and the reaper. Every docker call goes through an injectable
// `docker(args, {timeoutMs, maxOutput}) -> {code, stdout, stderr, timedOut, truncated}` so tests need no Docker.
import { spawn } from 'node:child_process';
import { isAbsolute, posix } from 'node:path';

export const ROLES = Object.freeze(['detonate', 'collect', 'analyse']);
export const OUTPUT_CAP_BYTES = 64 * 1024;
export const REAP_MAX_AGE_MS = 5 * 60_000;
export const EXIT_REASONS = Object.freeze(['time', 'oom', 'pids-limit']);
export const LIMITS = Object.freeze({ memoryBytes: 512 * 1024 * 1024, pidsLimit: 128, nanoCpus: 1_000_000_000, user: '10001:10001' });
export const JOB_LABEL = 'detonation-ocean.job';
export const ROLE_LABEL = 'detonation-ocean.role';
const RUNTIME = { detonate: 'runsc-trace', collect: 'runsc', analyse: 'runsc' };
const KILL_GRACE_MS = 10_000;
const JOB_ID_RE = /^[a-z0-9-]{1,48}$/;
const SECRET_NAME_RE = /VULTR_|KEY|TOKEN|SECRET/;
const HOST_PATHS = {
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

export const containerName = (jobId, role) => `do-${checkJobId(jobId)}-${checkRole(role)}`;
export const homeVolumeName = jobId => `do-${checkJobId(jobId)}-home`;

/** Environment a container may see: nothing but this allowlist (7.2). */
export const allowedEnv = (itemIndex = 0) => ({
  HOME: '/home/dana', USER: 'dana', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', DETONATION_SANDBOX: '1', JOB_ITEM: String(itemIndex),
});

export const tmpfsFor = role => ({
  '/tmp': 'rw,nosuid,nodev,size=64m',
  ...(checkRole(role) === 'detonate' ? {} : { '/out': 'rw,nosuid,nodev,noexec,size=8m' }),
});

/** Bind and volume mounts per role (6.3). `paths` holds the host files: sample | manifest | evidence, diff, static, script. */
export function mountsFor(jobId, role, paths = {}) {
  const home = homeVolumeName(jobId);
  const binds = HOST_PATHS[checkRole(role)].map(([key, target]) => {
    const source = paths[key];
    if (typeof source !== 'string' || !posix.isAbsolute(source) || /[,\n]|docker\.sock/.test(source)) throw new Error(`paths.${key} must be an absolute host path.`);
    return { type: 'bind', source, target, readOnly: true };
  });
  if (role === 'detonate') return [...binds, { type: 'volume', source: home, target: '/home/dana', readOnly: false }];
  if (role === 'collect') return [{ type: 'volume', source: home, target: '/home/dana', readOnly: true }, ...binds];
  return binds;
}

/** `docker volume create` arguments: the label lets teardown and the reaper find the home volume. */
export const homeVolumeCreateArgs = jobId => ['volume', 'create', '--label', `${JOB_LABEL}=${checkJobId(jobId)}`, homeVolumeName(jobId)];

/** Docker arguments for one container. Every isolation flag of 6.3 lives here so a test can pin them. */
export function buildContainerArgs({ jobId, role, image, paths, itemIndex = 0, command = [] }) {
  if (typeof image !== 'string' || !image || image.startsWith('-')) throw new Error('image must be a non-empty image reference.');
  const mounts = mountsFor(jobId, role, paths).flatMap(({ type, source, target, readOnly }) =>
    ['--mount', `type=${type},src=${source},dst=${target}${readOnly ? ',readonly' : ''}`]);
  return [
    'run', '--pull', 'never', '--name', containerName(jobId, role),
    '--runtime', RUNTIME[role],
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges:true',
    '--user', LIMITS.user,
    '--pids-limit', String(LIMITS.pidsLimit),
    '--memory', '512m', '--memory-swap', '512m',
    '--cpus', '1',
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

export function capBytes(text, cap = OUTPUT_CAP_BYTES) {
  const buffer = Buffer.from(text);
  return buffer.length <= cap ? { text, truncated: false } : { text: buffer.subarray(0, cap).toString('utf8'), truncated: true };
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

const attempt = (docker, args, options) => docker(args, options).catch(error => ({ code: 1, stdout: '', stderr: error.message }));
const lines = result => result.stdout.split('\n').map(line => line.trim()).filter(Boolean);

/**
 * Run one container under a wall-clock timer (`docker kill` when it fires), cap its output at 64 KB and inspect it.
 * The container is left in place for the isolation check; `teardown` removes it.
 */
export async function runContainer({ docker = dockerExec, wallClockMs, ...spec }) {
  if (!(wallClockMs > 0)) throw new Error('wallClockMs must be positive.');
  const args = buildContainerArgs(spec);
  const name = containerName(spec.jobId, spec.role);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; attempt(docker, ['kill', name]); }, wallClockMs);
  let result;
  try {
    result = await docker(args, { timeoutMs: wallClockMs + KILL_GRACE_MS });
  } finally {
    clearTimeout(timer);
  }
  const stdout = capBytes(result.stdout);
  const stderr = capBytes(result.stderr);
  const inspected = await attempt(docker, ['container', 'inspect', name]);
  return {
    name, code: result.code, timedOut: timedOut || Boolean(result.timedOut),
    stdout: stdout.text, stderr: stderr.text, truncated: stdout.truncated || stderr.truncated || Boolean(result.truncated),
    inspectJson: inspected.code === 0 ? inspected.stdout : null,
  };
}

const sameOptions = (a = '', b = '') => a.split(',').sort().join() === b.split(',').sort().join();

/**
 * Throws unless the container shows every flag of 6.3, the role's runtime and mount list, and no secret in its
 * environment. `secrets` are values that must not appear in any variable. The exit code is not checked: a killed
 * sample is classified by `classifyExit`.
 */
export function verifyIsolation(inspectJson, { jobId, role, paths, secrets = [] }) {
  const container = JSON.parse(inspectJson)?.[0];
  const host = container?.HostConfig ?? {};
  const networks = Object.keys(container?.NetworkSettings?.Networks ?? {});
  const labels = container?.Config?.Labels ?? {};
  const expectedMounts = mountsFor(jobId, role, paths);
  const mounts = (container?.Mounts ?? []).filter(mount => mount.Type !== 'tmpfs');
  const wantTmpfs = Object.entries(tmpfsFor(role));
  const gotTmpfs = host.Tmpfs ?? {};
  const secretValues = secrets.filter(Boolean);
  const secretEnv = (container?.Config?.Env ?? []).filter(entry => {
    const [name, ...rest] = entry.split('=');
    return SECRET_NAME_RE.test(name.toUpperCase()) || secretValues.includes(rest.join('='));
  });
  const problems = [];
  if (container?.Name !== `/${containerName(jobId, role)}`) problems.push('name');
  if (host.Runtime !== RUNTIME[role]) problems.push('runtime');
  if (host.NetworkMode !== 'none') problems.push('network-mode');
  if (networks.length !== 1 || networks[0] !== 'none') problems.push('networks');
  if (host.ReadonlyRootfs !== true) problems.push('read-only-root');
  if (!Array.isArray(host.CapDrop) || !host.CapDrop.some(cap => String(cap).toUpperCase() === 'ALL')) problems.push('cap-drop');
  if (host.Privileged === true || host.CapAdd?.length) problems.push('privileged');
  if (!(host.SecurityOpt ?? []).some(option => /^no-new-privileges(?:[:=]true)?$/.test(option))) problems.push('security-opt');
  if (container?.Config?.User !== LIMITS.user) problems.push('user');
  if (host.PidsLimit !== LIMITS.pidsLimit) problems.push('pids-limit');
  if (host.Memory !== LIMITS.memoryBytes) problems.push('memory');
  if (host.MemorySwap !== LIMITS.memoryBytes) problems.push('memory-swap');
  if (host.NanoCpus !== LIMITS.nanoCpus) problems.push('nano-cpus');
  if (Object.keys(gotTmpfs).length !== wantTmpfs.length || !wantTmpfs.every(([path, options]) => path in gotTmpfs && sameOptions(gotTmpfs[path], options))) problems.push('tmpfs');
  if (mounts.length !== expectedMounts.length || !expectedMounts.every(want => mounts.some(got =>
    got.Destination === want.target && got.Type === want.type && (want.type === 'volume' ? got.Name : got.Source) === want.source && got.RW === !want.readOnly))) problems.push('mounts');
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

/**
 * `tearing_down` container and volume part (7.4): rm -f each container, remove each volume, then confirm that
 * `docker ps -a` and `docker volume ls` filtered by the job label are both empty.
 */
export async function teardown(jobId, { docker = dockerExec, clock = () => new Date() } = {}) {
  const filter = `label=${JOB_LABEL}=${checkJobId(jobId)}`;
  const errors = [];
  const run = async args => {
    const result = await attempt(docker, args);
    if (result.code !== 0) errors.push(`docker ${args.slice(0, 2).join(' ')} failed: ${result.stderr.trim().slice(0, 200)}`);
    return result;
  };
  for (const id of lines(await run(['ps', '-a', '-q', '--filter', filter]))) await run(['rm', '-f', id]);
  for (const name of lines(await run(['volume', 'ls', '-q', '--filter', filter]))) await run(['volume', 'rm', name]);
  const left = [await run(['ps', '-a', '-q', '--filter', filter]), await run(['volume', 'ls', '-q', '--filter', filter])];
  const confirmed = left.every(result => result.code === 0 && result.stdout.trim() === '');
  return { confirmed, removedAt: confirmed ? clock().toISOString() : null, errors };
}

/** Removes labelled containers, then volumes, older than `maxAgeMs`. Items with an unreadable age are kept. */
export async function reap(maxAgeMs = REAP_MAX_AGE_MS, { docker = dockerExec, clock = () => new Date() } = {}) {
  const cutoff = clock().getTime() - maxAgeMs;
  const errors = [];
  const removed = { containers: [], volumes: [] };
  const sweep = async (listArgs, inspectArgs, remove, idKey, createdKey, into) => {
    const listed = await attempt(docker, [...listArgs, '--filter', `label=${JOB_LABEL}`]);
    if (listed.code !== 0) { errors.push(`docker ${listArgs[0]} failed: ${listed.stderr.trim().slice(0, 200)}`); return; }
    const ids = lines(listed);
    if (!ids.length) return;
    const inspected = await attempt(docker, [...inspectArgs, ...ids]);
    let items;
    try { items = JSON.parse(inspected.stdout); } catch { errors.push(`docker ${inspectArgs[0]} inspect output unreadable`); return; }
    for (const item of items) {
      const created = Date.parse(item[createdKey]);
      if (Number.isNaN(created)) { errors.push(`${item[idKey]}: age unreadable`); continue; }
      if (created > cutoff) continue;
      const result = await attempt(docker, [...remove, item[idKey]]);
      if (result.code === 0) removed[into].push(item[idKey]);
      else errors.push(`${item[idKey]}: ${result.stderr.trim().slice(0, 200)}`);
    }
  };
  await sweep(['ps', '-a', '-q'], ['container', 'inspect'], ['rm', '-f'], 'Id', 'Created', 'containers');
  await sweep(['volume', 'ls', '-q'], ['volume', 'inspect'], ['volume', 'rm'], 'Name', 'CreatedAt', 'volumes');
  return { removed, errors };
}

/**
 * Seed step (6.2): a short-lived container under the 6.3 flags copies the controller-built seed tree (read-only at /seed)
 * into the home volume. It is not one of ROLES, so it never appears in a receipt; `teardown` removes it by label.
 */
export function buildSeedArgs({ jobId, image, seedDir }) {
  if (typeof image !== 'string' || !image || image.startsWith('-')) throw new Error('image must be a non-empty image reference.');
  if (typeof seedDir !== 'string' || !isAbsolute(seedDir) || /[,\n]|docker\.sock/.test(seedDir)) throw new Error('seedDir must be an absolute host path.');
  return [
    'run', '--rm', '--pull', 'never', '--name', `do-${checkJobId(jobId)}-seed`,
    '--runtime', RUNTIME.collect,
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges:true',
    '--user', LIMITS.user,
    '--pids-limit', String(LIMITS.pidsLimit),
    '--memory', '512m', '--memory-swap', '512m',
    '--cpus', '1',
    '--tmpfs', `/tmp:${tmpfsFor('detonate')['/tmp']}`,
    '--env-file', '/dev/null',
    ...Object.entries(allowedEnv()).flatMap(([name, value]) => ['--env', `${name}=${value}`]),
    '--label', `${JOB_LABEL}=${jobId}`, '--label', `${ROLE_LABEL}=seed`,
    '--stop-timeout', '1',
    '--mount', `type=bind,src=${seedDir},dst=/seed,readonly`,
    '--mount', `type=volume,src=${homeVolumeName(jobId)},dst=/home/dana`,
    image, 'cp', '-R', '/seed/.', '/home/dana/',
  ];
}
