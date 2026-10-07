import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  OUTPUT_CAP_BYTES, allowedEnv, buildContainerArgs, classifyExit, dockerEnv, homeVolumeCreateArgs, reap, runContainer, teardown, verifyIsolation,
} from '../backend/detonation/containers.mjs';
import { buildReceipt, compareCanary, hashFile, receiptAllowsDone, validateReceipt } from '../backend/detonation/receipts.mjs';

const fixture = name => readFileSync(new URL(`./fixtures/detonation/inspect/${name}.json`, import.meta.url), 'utf8');
const jobId = 'j-abc123';
const base = '/var/lib/detonation-ocean/jobs/j-abc123';
const PATHS = {
  detonate: { sample: `${base}/sample.bin` },
  collect: { manifest: `${base}/seed-manifest.json` },
  analyse: { evidence: `${base}/evidence.json`, diff: `${base}/diff.json`, static: `${base}/static.json`, script: `${base}/script.py` },
};
const expected = role => ({ jobId, role, paths: PATHS[role] });
const argsFor = role => buildContainerArgs({ jobId, role, image: `detonation-ocean/${role}@sha256:abc`, paths: PATHS[role] });
const valuesOf = (args, flag) => args.flatMap((arg, i) => (arg === flag ? [args[i + 1]] : []));
const clone = value => JSON.parse(JSON.stringify(value));
const mutated = (name, change) => { const data = JSON.parse(fixture(name)); change(data[0]); return JSON.stringify(data); };

// A scripted docker daemon: labelled containers and volumes, ps / rm / volume / inspect answers.
function fakeDaemon({ containers = [], volumes = [], failRm = false, failVolumeRm = false } = {}) {
  const state = { containers: clone(containers), volumes: clone(volumes), calls: [] };
  const matches = (item, filter) => { const [, key, value] = /^label=([^=]+)(?:=(.*))?$/.exec(filter) ?? []; return item.labels[key] !== undefined && (value === undefined || item.labels[key] === value); };
  const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
  const docker = async args => {
    state.calls.push(args);
    const filter = args[args.indexOf('--filter') + 1];
    if (args[0] === 'ps') return ok(state.containers.filter(c => matches(c, filter)).map(c => `${c.id}\n`).join(''));
    if (args[0] === 'volume' && args[1] === 'ls') return ok(state.volumes.filter(v => matches(v, filter)).map(v => `${v.name}\n`).join(''));
    if (args[0] === 'rm') {
      if (failRm) return { code: 1, stdout: '', stderr: 'Error response from daemon: removal in progress' };
      state.containers = state.containers.filter(c => c.id !== args[2]);
      return ok();
    }
    if (args[0] === 'volume' && args[1] === 'rm') {
      if (failVolumeRm) return { code: 1, stdout: '', stderr: 'volume is in use' };
      state.volumes = state.volumes.filter(v => v.name !== args[2]);
      return ok();
    }
    if (args[0] === 'container' && args[1] === 'inspect') return ok(JSON.stringify(args.slice(2).map(id => ({ Id: id, Created: state.containers.find(c => c.id === id).created }))));
    if (args[0] === 'volume' && args[1] === 'inspect') return ok(JSON.stringify(args.slice(2).map(name => ({ Name: name, CreatedAt: state.volumes.find(v => v.name === name).created }))));
    throw new Error(`unexpected docker call ${args.join(' ')}`);
  };
  docker.state = state;
  return docker;
}
const labelled = id => ({ [`detonation-ocean.job`]: id, 'detonation-ocean.role': 'detonate' });

test('docker args carry every 6.3 flag for each role, with the role runtime and mounts', () => {
  for (const role of ['detonate', 'collect', 'analyse']) {
    const args = argsFor(role);
    const single = flag => { const v = valuesOf(args, flag); assert.equal(v.length, 1, flag); return v[0]; };
    assert.equal(args[0], 'run');
    assert.equal(single('--runtime'), role === 'detonate' ? 'runsc-trace' : 'runsc');
    assert.equal(single('--network'), 'none');
    assert.ok(args.includes('--read-only'));
    assert.equal(single('--cap-drop'), 'ALL');
    assert.equal(single('--security-opt'), 'no-new-privileges:true');
    assert.equal(single('--user'), '10001:10001');
    assert.equal(single('--pids-limit'), '128');
    assert.equal(single('--memory'), '512m');
    assert.equal(single('--memory-swap'), '512m');
    assert.equal(single('--cpus'), '1');
    assert.ok(valuesOf(args, '--tmpfs').includes('/tmp:rw,nosuid,nodev,size=64m'));
    assert.equal(single('--env-file'), '/dev/null');
    assert.equal(single('--pull'), 'never');
    assert.equal(single('--stop-timeout'), '1');
    assert.deepEqual(valuesOf(args, '--label'), [`detonation-ocean.job=${jobId}`, `detonation-ocean.role=${role}`]);
    assert.equal(single('--name'), `do-${jobId}-${role}`);
    assert.ok(!['--privileged', '-v', '--volume', '-p', '--publish', '--net', '--network=host'].some(flag => args.includes(flag)));
    assert.ok(!args.join(' ').includes('docker.sock'));
  }
  assert.deepEqual(valuesOf(argsFor('detonate'), '--mount'), [
    `type=bind,src=${base}/sample.bin,dst=/in/sample,readonly`,
    'type=volume,src=do-j-abc123-home,dst=/home/dana',
  ]);
  assert.deepEqual(valuesOf(argsFor('collect'), '--mount'), [
    'type=volume,src=do-j-abc123-home,dst=/home/dana,readonly',
    `type=bind,src=${base}/seed-manifest.json,dst=/in/seed-manifest.json,readonly`,
  ]);
  assert.deepEqual(valuesOf(argsFor('analyse'), '--mount').map(mount => mount.split(',').at(-1)), ['readonly', 'readonly', 'readonly', 'readonly']);
  assert.ok(valuesOf(argsFor('analyse'), '--tmpfs').includes('/out:rw,nosuid,nodev,noexec,size=8m'));
  assert.deepEqual(homeVolumeCreateArgs(jobId), ['volume', 'create', '--label', 'detonation-ocean.job=j-abc123', 'do-j-abc123-home']);
});

test('docker args refuse bad job ids, images and host paths', () => {
  const ok = { jobId, role: 'detonate', image: 'img', paths: PATHS.detonate };
  assert.throws(() => buildContainerArgs({ ...ok, jobId: 'J;rm' }), /jobId/);
  assert.throws(() => buildContainerArgs({ ...ok, role: 'root' }), /role/);
  assert.throws(() => buildContainerArgs({ ...ok, image: '--privileged' }), /image/);
  for (const sample of ['relative/path', '/tmp/a,dst=/etc', '/var/run/docker.sock', undefined]) {
    assert.throws(() => buildContainerArgs({ ...ok, paths: { sample } }), /paths\.sample/, String(sample));
  }
});

test('AT-1 (arg level): the container environment is the allowlist and nothing else', () => {
  const allowlist = ['DETONATION_SANDBOX', 'HOME', 'JOB_ITEM', 'LANG', 'PATH', 'USER'];
  for (const role of ['detonate', 'collect', 'analyse']) {
    const args = buildContainerArgs({ jobId, role, image: 'img', paths: PATHS[role], itemIndex: 3 });
    const env = Object.fromEntries(valuesOf(args, '--env').map(entry => entry.split(/=(.*)/s).slice(0, 2)));
    assert.deepEqual(Object.keys(env).sort(), allowlist);
    assert.equal(env.HOME, '/home/dana');
    assert.equal(env.USER, 'dana');
    assert.equal(env.JOB_ITEM, '3');
    assert.equal(env.DETONATION_SANDBOX, '1');
    assert.deepEqual(valuesOf(args, '--env-file'), ['/dev/null']);
    assert.ok(!args.includes('--env-file=') && !args.some(arg => /^--env=|^-e$/.test(arg)));
  }
  assert.deepEqual(allowedEnv(), { HOME: '/home/dana', USER: 'dana', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', DETONATION_SANDBOX: '1', JOB_ITEM: '0' });
});

test('the docker child process gets only PATH, HOME and DOCKER_HOST', () => {
  const source = { PATH: '/bin', HOME: '/h', DOCKER_HOST: 'unix:///x', VULTR_API_KEY: 'k', SECRET_TOKEN: 't', USERPROFILE: 'C:\\u' };
  assert.deepEqual(dockerEnv(source), { PATH: '/bin', HOME: '/h', DOCKER_HOST: 'unix:///x' });
  assert.deepEqual(dockerEnv({ PATH: '/bin' }), { PATH: '/bin' });
});

test('AT-16: the recorded inspect fixtures pass the isolation check and yield a receipt record', () => {
  const detonate = verifyIsolation(fixture('detonate'), expected('detonate'));
  assert.deepEqual(detonate, {
    role: 'detonate', runtime: 'runsc-trace', network: 'none', readOnlyRoot: true, capDrop: ['ALL'], user: '10001:10001',
    memoryBytes: 536870912, pidsLimit: 128, nanoCpus: 1000000000, secretEnvVars: 0, createdAt: '2026-10-07T12:00:00.482913755Z',
  });
  assert.equal(verifyIsolation(fixture('analyse'), expected('analyse')).runtime, 'runsc');
});

test('AT-16: the isolation check fails for each 6.3 flag removed or altered', () => {
  const cases = [
    ['name', c => { c.Name = '/do-j-other-detonate'; }],
    ['runtime', c => { c.HostConfig.Runtime = 'runc'; }],
    ['runtime', c => { delete c.HostConfig.Runtime; }],
    ['runtime', c => { c.HostConfig.Runtime = 'runsc'; }], // detonate must use runsc-trace
    ['network-mode', c => { c.HostConfig.NetworkMode = 'bridge'; }],
    ['networks', c => { c.NetworkSettings.Networks = { none: {}, bridge: {} }; }],
    ['read-only-root', c => { c.HostConfig.ReadonlyRootfs = false; }],
    ['cap-drop', c => { c.HostConfig.CapDrop = null; }],
    ['cap-drop', c => { c.HostConfig.CapDrop = ['NET_RAW']; }],
    ['privileged', c => { c.HostConfig.Privileged = true; }],
    ['privileged', c => { c.HostConfig.CapAdd = ['SYS_ADMIN']; }],
    ['security-opt', c => { c.HostConfig.SecurityOpt = null; }],
    ['security-opt', c => { c.HostConfig.SecurityOpt = ['seccomp=unconfined']; }],
    ['user', c => { c.Config.User = ''; }],
    ['user', c => { c.Config.User = '0:0'; }],
    ['pids-limit', c => { c.HostConfig.PidsLimit = 0; }],
    ['pids-limit', c => { c.HostConfig.PidsLimit = 4096; }],
    ['memory', c => { c.HostConfig.Memory = 0; }],
    ['memory-swap', c => { c.HostConfig.MemorySwap = -1; }],
    ['nano-cpus', c => { c.HostConfig.NanoCpus = 0; }],
    ['nano-cpus', c => { c.HostConfig.NanoCpus = 4_000_000_000; }],
    ['tmpfs', c => { delete c.HostConfig.Tmpfs; }],
    ['tmpfs', c => { c.HostConfig.Tmpfs['/tmp'] = 'rw,nosuid,nodev,size=4g'; }],
    ['labels', c => { delete c.Config.Labels['detonation-ocean.job']; }],
    ['labels', c => { c.Config.Labels['detonation-ocean.role'] = 'collect'; }],
    ['stop-timeout', c => { delete c.Config.StopTimeout; }],
    ['mounts', c => { c.Mounts.pop(); }],
    ['mounts', c => { c.Mounts[0].RW = true; }],
    ['mounts', c => { c.Mounts[0].Source = '/etc/shadow'; }],
    ['mounts', c => { c.Mounts[1].Name = 'do-j-other-home'; }],
    ['mounts', c => { c.Mounts.push({ Type: 'bind', Source: '/var/run/docker.sock', Destination: '/var/run/docker.sock', RW: true }); }],
    ['mounts', c => { c.Mounts.push({ Type: 'bind', Source: '/var/lib/detonation-ocean', Destination: '/data', RW: false }); }],
  ];
  for (const [problem, change] of cases) {
    assert.throws(() => verifyIsolation(mutated('detonate', change), expected('detonate')), new RegExp(`isolation check failed:.*\\b${problem}\\b`), `${problem}: ${change}`);
  }
  // Role-specific lists: the analyse fixture checked as a collect container fails, and an extra /out mount fails.
  assert.throws(() => verifyIsolation(fixture('analyse'), expected('collect')), /name.*mounts/);
  assert.throws(() => verifyIsolation(mutated('analyse', c => { delete c.HostConfig.Tmpfs['/out']; }), expected('analyse')), /tmpfs/);
  assert.throws(() => verifyIsolation(mutated('analyse', c => { c.Mounts[3].RW = true; }), expected('analyse')), /mounts/);
  assert.throws(() => verifyIsolation('[]', expected('detonate')), /isolation check failed/);
});

test('isolation check: no env var named VULTR_/KEY/TOKEN/SECRET and no value equal to a provided secret', () => {
  const withEnv = entry => mutated('detonate', c => c.Config.Env.push(entry));
  for (const entry of ['VULTR_API_KEY=abc', 'AWS_ACCESS_KEY_ID=abc', 'GITHUB_TOKEN=abc', 'client_secret=abc', 'API_KEY']) {
    assert.throws(() => verifyIsolation(withEnv(entry), expected('detonate')), /isolation check failed:.*\benv\b/, entry);
  }
  const leaked = withEnv('HARMLESS_NAME=sk-live-1234567890');
  assert.doesNotThrow(() => verifyIsolation(leaked, expected('detonate')));
  assert.throws(() => verifyIsolation(leaked, { ...expected('detonate'), secrets: ['unrelated', 'sk-live-1234567890'] }), /\benv\b/);
  assert.doesNotThrow(() => verifyIsolation(leaked, { ...expected('detonate'), secrets: ['', 'sk-live-123'] }));
});

test('exit classification: OOMKilled, wall-clock time and pids limit from the trace flag', () => {
  const exited = (code, oom = false) => JSON.stringify([{ State: { ExitCode: code, OOMKilled: oom } }]);
  assert.deepEqual(classifyExit(exited(0)), { code: 0, reason: null });
  assert.deepEqual(classifyExit(exited(137, true)), { code: 137, reason: 'oom' });
  assert.deepEqual(classifyExit(exited(137), { timedOut: true }), { code: 137, reason: 'time' });
  assert.deepEqual(classifyExit(exited(1), { pidsLimitHit: true }), { code: 1, reason: 'pids-limit' });
  assert.deepEqual(classifyExit(exited(137)), { code: 137, reason: null });
  assert.equal(classifyExit(exited(137, true), { timedOut: true }).reason, 'oom');
});

test('run: the wall-clock timer fires docker kill, a quick run is never killed, output is capped at 64 KB', async () => {
  const spec = { jobId, role: 'detonate', image: 'img', paths: PATHS.detonate };
  const calls = [];
  let release;
  const hanging = async args => {
    calls.push(args);
    if (args[0] === 'run') await new Promise(resolve => { release = resolve; });
    if (args[0] === 'kill') release();
    return { code: args[0] === 'run' ? 137 : 0, stdout: '', stderr: '', timedOut: false };
  };
  const slow = await runContainer({ ...spec, docker: hanging, wallClockMs: 20 });
  assert.equal(slow.timedOut, true);
  assert.equal(slow.code, 137);
  assert.deepEqual(calls.map(call => call[0]), ['run', 'kill', 'container']);
  assert.deepEqual(calls[1], ['kill', `do-${jobId}-detonate`]);

  const quickCalls = [];
  const noisy = 'x'.repeat(OUTPUT_CAP_BYTES * 3);
  const quick = await runContainer({
    ...spec, wallClockMs: 50,
    docker: async args => { quickCalls.push(args[0]); return { code: 0, stdout: args[0] === 'run' ? noisy : '[{"State":{}}]', stderr: args[0] === 'run' ? 'é'.repeat(OUTPUT_CAP_BYTES) : '', timedOut: false }; },
  });
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.deepEqual(quickCalls, ['run', 'container']);
  assert.equal(quick.timedOut, false);
  assert.equal(Buffer.byteLength(quick.stdout), OUTPUT_CAP_BYTES);
  assert.ok(Buffer.byteLength(quick.stderr) <= OUTPUT_CAP_BYTES);
  assert.equal(quick.truncated, true);
  assert.equal(quick.inspectJson, '[{"State":{}}]');

  const small = await runContainer({ ...spec, wallClockMs: 50, docker: async () => ({ code: 0, stdout: 'hi', stderr: '', timedOut: false }) });
  assert.equal(small.truncated, false);
  await assert.rejects(runContainer({ ...spec, wallClockMs: 0, docker: async () => ({}) }), /wallClockMs/);
});

test('AT-9 logic: teardown removes every labelled container and volume, then confirms both lists are empty', async () => {
  const docker = fakeDaemon({
    containers: [{ id: 'c1', labels: labelled(jobId) }, { id: 'c2', labels: labelled(jobId) }, { id: 'other', labels: labelled('j-zzz') }],
    volumes: [{ name: 'do-j-abc123-home', labels: { 'detonation-ocean.job': jobId } }, { name: 'do-j-zzz-home', labels: { 'detonation-ocean.job': 'j-zzz' } }],
  });
  const result = await teardown(jobId, { docker, clock: () => new Date('2026-10-07T12:01:00Z') });
  assert.deepEqual(result, { confirmed: true, removedAt: '2026-10-07T12:01:00.000Z', errors: [] });
  assert.deepEqual(docker.state.containers.map(c => c.id), ['other']);
  assert.deepEqual(docker.state.volumes.map(v => v.name), ['do-j-zzz-home']);
  const filter = 'label=detonation-ocean.job=j-abc123';
  assert.deepEqual(docker.state.calls, [
    ['ps', '-a', '-q', '--filter', filter], ['rm', '-f', 'c1'], ['rm', '-f', 'c2'],
    ['volume', 'ls', '-q', '--filter', filter], ['volume', 'rm', 'do-j-abc123-home'],
    ['ps', '-a', '-q', '--filter', filter], ['volume', 'ls', '-q', '--filter', filter],
  ]);
  assert.equal((await teardown(jobId, { docker })).confirmed, true, 'an already clean job confirms');
});

test('AT-10 logic: teardown with docker rm failing is not confirmed and reports the error', async () => {
  const docker = fakeDaemon({ containers: [{ id: 'c1', labels: labelled(jobId) }], volumes: [], failRm: true });
  const result = await teardown(jobId, { docker });
  assert.equal(result.confirmed, false);
  assert.equal(result.removedAt, null);
  assert.match(result.errors[0], /docker rm -f failed: .*removal in progress/);

  const stuckVolume = fakeDaemon({ containers: [], volumes: [{ name: 'do-j-abc123-home', labels: { 'detonation-ocean.job': jobId } }], failVolumeRm: true });
  assert.equal((await teardown(jobId, { docker: stuckVolume })).confirmed, false);

  const unreachable = async () => { throw new Error('docker CLI unavailable'); };
  const down = await teardown(jobId, { docker: unreachable });
  assert.equal(down.confirmed, false);
  assert.ok(down.errors.length >= 2);
  await assert.rejects(teardown('Bad Id', { docker }), /jobId/);
});

test('reaper: removes only labelled containers and volumes older than the age limit, containers first', async () => {
  const now = new Date('2026-10-07T12:10:00Z');
  const docker = fakeDaemon({
    containers: [
      { id: 'old', created: '2026-10-07T12:00:00Z', labels: labelled('j-old') },
      { id: 'young', created: '2026-10-07T12:08:00Z', labels: labelled('j-young') },
      { id: 'unlabelled', created: '2026-10-07T11:00:00Z', labels: {} },
    ],
    volumes: [
      { name: 'do-j-old-home', created: '2026-10-07T12:00:01Z', labels: { 'detonation-ocean.job': 'j-old' } },
      { name: 'do-j-young-home', created: '2026-10-07T12:09:00Z', labels: { 'detonation-ocean.job': 'j-young' } },
      { name: 'unrelated', created: '2026-10-07T10:00:00Z', labels: { app: 'x' } },
    ],
  });
  const result = await reap(undefined, { docker, clock: () => now });
  assert.deepEqual(result, { removed: { containers: ['old'], volumes: ['do-j-old-home'] }, errors: [] });
  assert.deepEqual(docker.state.containers.map(c => c.id), ['young', 'unlabelled']);
  assert.deepEqual(docker.state.volumes.map(v => v.name), ['do-j-young-home', 'unrelated']);
  const removals = docker.state.calls.filter(call => call.includes('rm'));
  assert.deepEqual(removals, [['rm', '-f', 'old'], ['volume', 'rm', 'do-j-old-home']]);

  const strict = await reap(60_000, { docker, clock: () => now });
  assert.deepEqual(strict.removed, { containers: ['young'], volumes: ['do-j-young-home'] });

  const failing = fakeDaemon({ containers: [{ id: 'old', created: '2026-10-07T12:00:00Z', labels: labelled('j-old') }], failRm: true });
  const failed = await reap(undefined, { docker: failing, clock: () => now });
  assert.deepEqual(failed.removed.containers, []);
  assert.equal(failed.errors.length, 1);
});

const goodContainer = (role, exit = { code: 0, reason: null }) => ({ ...verifyIsolation(fixture(role), expected(role)), exit });
const inference = { provider: 'vultr-serverless-inference', calls: 4, model: 'm' };
const confirmed = { confirmed: true, removedAt: '2026-10-07T12:01:00.000Z', errors: [] };
const receiptFor = (overrides = {}) => buildReceipt({
  jobId, containers: [goodContainer('detonate', { code: 137, reason: 'pids-limit' }), goodContainer('analyse')], teardown: confirmed,
  uploadDeleted: true, hostCanary: 'unchanged', inference, ...overrides,
});

test('receipt: built from container records, valid, and done only with confirmed teardown and an unchanged canary', () => {
  const receipt = receiptFor();
  assert.deepEqual(validateReceipt(receipt), { ok: true, problems: [] });
  assert.deepEqual(receipt.limitsHit, ['pids-limit']);
  assert.equal(receipt.volumesRemoved, true);
  assert.equal(receipt.containers[0].removedAt, confirmed.removedAt);
  assert.equal(receipt.containers[0].secretEnvVars, 0);
  assert.equal(receiptAllowsDone(receipt), true);

  const unconfirmed = receiptFor({ teardown: { confirmed: false, removedAt: null, errors: ['x'] } });
  assert.equal(validateReceipt(unconfirmed).ok, true);
  assert.equal(unconfirmed.teardownConfirmed, false);
  assert.equal(unconfirmed.volumesRemoved, false);
  assert.equal(receiptAllowsDone(unconfirmed), false);

  const changed = receiptFor({ hostCanary: 'changed' });
  assert.equal(validateReceipt(changed).ok, true);
  assert.equal(receiptAllowsDone(changed), false);
  assert.deepEqual(receiptFor({ containers: [goodContainer('detonate', { code: 137, reason: 'time' }), goodContainer('analyse', { code: 137, reason: 'oom' })] }).limitsHit, ['time', 'oom']);
});

test('receipt validation rejects missing or weakened fields', () => {
  const cases = [
    ['containers', r => { r.containers = []; }],
    ['containers[0].network', r => { r.containers[0].network = 'bridge'; }],
    ['containers[0].readOnlyRoot', r => { r.containers[0].readOnlyRoot = false; }],
    ['containers[0].capDrop', r => { r.containers[0].capDrop = []; }],
    ['containers[0].pidsLimit', r => { r.containers[0].pidsLimit = 0; }],
    ['containers[0].secretEnvVars', r => { r.containers[0].secretEnvVars = 1; }],
    ['containers[0].runtime', r => { r.containers[0].runtime = 'runc'; }],
    ['containers[0].exit', r => { r.containers[0].exit = { code: 1, reason: 'meteor' }; }],
    ['containers[0].removedAt', r => { r.containers[0].removedAt = null; }],
    ['limitsHit', r => { r.limitsHit = []; }],
    ['hostCanary', r => { r.hostCanary = 'unknown'; }],
    ['uploadDeleted', r => { delete r.uploadDeleted; }],
    ['volumesRemoved', r => { r.teardownConfirmed = false; r.containers.forEach(c => { c.removedAt = null; }); }],
    ['inference', r => { r.inference = {}; }],
    ['jobId', r => { r.jobId = ''; }],
  ];
  for (const [problem, change] of cases) {
    const receipt = clone(receiptFor());
    change(receipt);
    const { ok, problems } = validateReceipt(receipt);
    assert.equal(ok, false, problem);
    assert.ok(problems.includes(problem), `${problem} in ${problems}`);
    assert.equal(receiptAllowsDone(receipt), false, problem);
  }
  assert.equal(validateReceipt(null).ok, false);
});

test('host canary: hash before and after; any change or missing hash is "changed"', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'do-canary-'));
  try {
    const canary = join(dir, 'host-canary');
    writeFileSync(canary, Buffer.from('0123456789abcdef'));
    const before = await hashFile(canary);
    assert.match(before, /^[0-9a-f]{64}$/);
    assert.equal(compareCanary(before, await hashFile(canary)), 'unchanged');
    writeFileSync(canary, Buffer.from('0123456789abcdeX'));
    assert.equal(compareCanary(before, await hashFile(canary)), 'changed');
    assert.equal(compareCanary(undefined, undefined), 'changed');
    await assert.rejects(hashFile(join(dir, 'missing')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
