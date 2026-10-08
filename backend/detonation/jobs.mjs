// Detonation job pipeline (docs/SPEC.md 5.1, 5.4, 6.2, 7.3, 7.4; events: docs/detonation/EVENTS.md).
// State machine, queue, rate limits, encrypted upload, canary seed, teardown and the reaper. Time, docker, stages,
// inference and the data directory are injectable so tests need no Docker, network or clock.
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAnalysis } from './analysis-loop.mjs';
import { REAP_MAX_AGE_MS, buildSeedArgs, dockerExec, homeVolumeCreateArgs, reap, teardown } from './containers.mjs';
import { detectType, sizeTier } from './filetype.mjs';
import { evaluate } from './findings.mjs';
import { createInferenceClient } from './inference.mjs';
import { addResult, applyBatch, loadState, publicView, saveState } from './ocean-state.mjs';
import { buildReceipt, compareCanary, hashFile, receiptAllowsDone, validateReceipt } from './receipts.mjs';
import * as replay from './replay.mjs';
import { MAX_DEPTH, MAX_ENTRIES, MAX_UNPACKED_BYTES } from './runner-result.mjs';
import { createStages, runnerKind } from './stages.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const SEED_SOURCE = join(root, 'deploy/detonation/seed/home/dana');
const CANARY_PLACEHOLDER = '{{CANARY}}';
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const JOB_TTL_MS = HOUR_MS;
const MAX_EVIDENCE = 500;
const MAX_ARTIFACT_BYTES = 8 * 1024 * 1024;
const ARTIFACT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.(?:png|svg|json|txt|csv)$/;
const SECRET_NAME_RE = /KEY|TOKEN|SECRET/;
const PATH_LABELS = { run: 'Executed on Linux', wine: 'Ran under Wine', emulate: 'Emulated', inspect: 'Inspected' };
const STAGE_EVENTS = new Set(['coverage', 'parser-attempt']);
const EMULATED_TYPES = new Set(['exe']); // typed 'wine' by filetype.mjs; the Wine step is not built, so Speakeasy emulates them
const ITEM_RESERVE_MS = 70_000; // left for collecting, analysing and explaining when children are detonated one after another
// The detonating cap (CAPS_MS.detonate) is the container's wall clock; create, inspect and a confirmed kill happen around it.
const DETONATE_GRACE_MS = 5_000;

/** Whole-job and per-stage caps (5.1). The analysing cap is three attempts of 30 s run + 30 s model call. */
export const CAPS_MS = Object.freeze({ job: 180_000, prep: 15_000, detonate: 30_000, collect: 10_000, analyse: 180_000, explain: 30_000 });
export const LIMITS_DEFAULT = Object.freeze({ concurrency: 2, queueMax: 10, perIpHour: 3, perDay: 50 });

export class JobError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const sha256 = data => createHash('sha256').update(data);

/** The run path of a detected type (5.2, 6.6): inspect-only for an unsupported type or a file over 10 MB, Speakeasy for the exe types. */
function pathFor(found, tier) {
  const path = tier === 'static' || !found.supported ? 'inspect' : found.path;
  return path === 'wine' && EMULATED_TYPES.has(found.detectedType) ? 'emulate' : path;
}

const safeExtension = name => (/^[a-z0-9_+-]{0,12}$/.test(name) ? name : '');
const tagged = (list, index) => (index === 0 || !Array.isArray(list) ? list : list.map(item => ({ ...item, item: index })));

/** Replaces every value of an env var whose name contains KEY, TOKEN or SECRET (7.2). */
export function createRedactor(env) {
  const secrets = Object.entries(env).filter(([name, value]) => SECRET_NAME_RE.test(name.toUpperCase()) && typeof value === 'string' && value.length >= 4).map(([, value]) => value);
  return text => secrets.reduce((out, secret) => out.split(secret).join('[redacted]'), text);
}

function parseKey(value) {
  if (!value) return randomBytes(32);
  const key = Buffer.from(value, /^[0-9a-f]{64}$/i.test(value) ? 'hex' : 'base64');
  if (key.length !== 32) throw new TypeError('UPLOAD_ENCRYPTION_KEY must be 32 bytes, hex or base64.');
  return key;
}

// AES-256-GCM file layout: 12-byte IV, 16-byte tag, ciphertext.
function seal(key, plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

function open(key, blob) {
  const decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
  decipher.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([decipher.update(blob.subarray(28)), decipher.final()]);
}

/** 10 characters of A-Z0-9 (deploy/detonation/seed/README.md). */
export const newCanaryToken = () => Array.from({ length: 10 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[randomInt(36)]).join('');

/** Copies the seed profile into `<jobDir>/seed` with the canary substituted byte for byte; writes `<jobDir>/seed-manifest.json`. */
export async function materialiseSeed({ jobDir, token, source = SEED_SOURCE }) {
  const seedDir = join(jobDir, 'seed');
  const manifest = [];
  for (const entry of await readdir(source, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const from = join(entry.parentPath, entry.name);
    const rel = relative(source, from).split(sep).join('/');
    const data = Buffer.from((await readFile(from)).toString('latin1').replaceAll(CANARY_PLACEHOLDER, token), 'latin1');
    const to = join(seedDir, ...rel.split('/'));
    await mkdir(dirname(to), { recursive: true, mode: 0o755 });
    await writeFile(to, data, { mode: 0o644 });
    manifest.push({ path: `/home/dana/${rel}`, size: data.length, sha256: sha256(data).digest('hex') });
  }
  manifest.sort((a, b) => a.path.localeCompare(b.path));
  await writeFile(join(jobDir, 'seed-manifest.json'), JSON.stringify(manifest), { mode: 0o644 });
  return { seedDir, manifest };
}

let creatureNames;
const creatureName = id => (creatureNames ??= new Map(JSON.parse(readFileSync(join(root, 'data/creatures.json'), 'utf8')).creatures.map(c => [c.findingId, c.creature]))).get(id) ?? id;

// Sorted by time, capped, and numbered so a finding can cite an item (EVIDENCE.md).
function normaliseEvidence(items) {
  const list = items.filter(item => item && typeof item === 'object' && typeof item.kind === 'string');
  list.sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
  return { evidence: list.slice(0, MAX_EVIDENCE).map((item, index) => ({ ...item, id: `ev-${index + 1}` })), truncated: list.length > MAX_EVIDENCE };
}

/**
 * Stage functions take the job context `ctx` and may be replaced. Contracts:
 *   detonate(ctx)   -> {containers}                              ctx.paths.sample is the decrypted upload
 *   collect(ctx)    -> {containers, evidence, diffSummary?, staticResults?}
 *   parseTrace(ctx) -> evidence[]
 *   analyse(ctx)    -> runAnalysis result (attempts, artifacts, explanation, modelAvailable) plus {containers}
 *   explain(ctx)    -> {text, modelAvailable}
 *   runScript(code) -> {exitCode, stderr, artifacts}             used by the default analyse
 * `containers` are verifyIsolation records plus `exit` (receipts.mjs). detonate, collect, parseTrace and runScript default to
 * the Docker and gVisor stages of stages.mjs.
 */
export function defaultStages(env = process.env) {
  return {
    ...createStages({ env }),
    analyse: ctx => runAnalysis({ verdict: ctx.verdict, evidenceSummary: ctx.evidence, diffSummary: ctx.diffSummary, staticResults: ctx.staticResults, model: ctx.model, runScript: ctx.runScript, emit: ctx.emitAttempt }),
    explain: ctx => ({ text: ctx.analysis.explanation, modelAvailable: ctx.analysis.modelAvailable }),
  };
}

export function createJobController({
  env = process.env,
  dataDir = env.DETONATION_DATA_DIR || '/var/lib/detonation-ocean',
  docker = dockerExec,
  clock = () => new Date(),
  logger = console.log,
  stages: stageOverrides = {},
  desktopHub, // the server's in-process DesktopEventHub: the evidence replay (9.1) is published to it under the job id; without it there is no replay
  inference = createInferenceClient({ env }),
  caps: capOverrides = {},
  limits: limitOverrides = {},
  seedSource = SEED_SOURCE,
  reaperIntervalMs = MINUTE_MS,
  batchIntervalMs = 5 * MINUTE_MS,
} = {}) {
  const stages = { ...defaultStages(env), ...Object.fromEntries(Object.entries(stageOverrides).filter(([, stage]) => stage)) };
  const caps = { ...CAPS_MS, ...capOverrides };
  const limits = { ...LIMITS_DEFAULT, ...limitOverrides };
  const enabled = env.DETONATION_ENABLED === 'true';
  const key = parseKey(env.UPLOAD_ENCRYPTION_KEY);
  const redact = createRedactor(env);
  const seedImage = env.DETONATION_SEED_IMAGE || env.DETONATION_DETONATE_IMAGE || 'detonation-ocean/detonate';
  const jobsDir = join(dataDir, 'jobs');
  const canaryFile = join(dataDir, 'host-canary');
  const oceanFile = join(dataDir, 'ocean-state.json');
  const now = () => clock().getTime();
  const jobs = new Map();
  const active = new Set();
  const waiters = [];
  const hits = new Map();
  const pending = [];
  const oceanState = loadState(oceanFile);
  let batchAt = clock().toISOString();
  let dayHits = [];
  let acceptingJobs = false;
  let inFlight = 0;
  let running = 0;
  let timers = [];

  // Logs carry the job id, stage, timings, limits and errors only: never file names, content, hashes or secrets (15.5).
  const log = fields => logger(redact(JSON.stringify({ at: clock().toISOString(), ...fields })));

  function emit(job, event, data) {
    const record = { id: ++job.seq, event, data };
    job.events.push(record);
    for (const listener of job.listeners) listener(record);
  }

  function setStage(job, stage, extra = {}) {
    job.state = stage;
    emit(job, 'stage', { stage, at: clock().toISOString(), ...extra });
    log({ job: job.id, stage, ms: now() - job.startedAt });
  }

  const recent = (list, ms, at) => list.filter(time => at - time < ms);
  function rateLimited(ip) {
    const at = now();
    dayHits = recent(dayHits, DAY_MS, at);
    return recent(hits.get(ip) ?? [], HOUR_MS, at).length >= limits.perIpHour || dayHits.length >= limits.perDay;
  }

  /** `null` when a job may be submitted, else `{status, message}` (4.2: 503 not accepting or queue full, 429 rate limit). */
  function admit(ip) {
    if (!enabled || !acceptingJobs) return { status: 503, message: 'Uploads are not being accepted right now.' };
    if (inFlight >= limits.concurrency + limits.queueMax) return { status: 503, message: 'The queue is full. Try again shortly.' };
    if (rateLimited(ip)) return { status: 429, message: 'Rate limit reached. Try again later.' };
    return null;
  }

  const acquire = () => (running < limits.concurrency ? (running += 1, Promise.resolve()) : new Promise(resolve => waiters.push(resolve)));
  const release = () => { const next = waiters.shift(); if (next) next(); else running -= 1; };

  async function seedHome(ctx) {
    const { manifest } = await materialiseSeed({ jobDir: ctx.jobDir, token: ctx.canaryToken, source: seedSource });
    ctx.seedManifest = manifest;
    await writeFile(ctx.paths.sample, open(key, await readFile(join(ctx.jobDir, 'upload.enc'))), { mode: 0o644 });
    const created = await docker(homeVolumeCreateArgs(ctx.jobId), { timeoutMs: caps.prep });
    if (created.code !== 0) throw new JobError(500, 'The sandbox volume could not be created.');
    const seeded = await docker(buildSeedArgs({ jobId: ctx.jobId, image: seedImage, jobDir: ctx.jobDir }), { timeoutMs: caps.prep });
    if (seeded.code !== 0) throw new JobError(500, 'The sandbox profile could not be seeded.');
  }

  async function processJob(job, file, claimedName) {
    const jobId = job.id;
    const jobDir = join(jobsDir, jobId);
    const abort = new AbortController();
    const model = { available: () => inference.available(), complete: (messages, options) => { ctx.inferenceCalls += 1; return inference.complete(messages, options); } };
    const ctx = {
      jobId, jobDir, docker, clock, caps, signal: abort.signal, containers: [], evidence: [], inferenceCalls: 0, itemIndex: 0,
      paths: { sample: join(jobDir, 'sample.bin'), manifest: join(jobDir, 'seed-manifest.json') },
      canaryToken: newCanaryToken(), model, runScript: code => stages.runScript(code, ctx),
      emit: (event, data) => { if (STAGE_EVENTS.has(event)) emit(job, event, data); },
      emitAttempt: ({ type, ...data }) => emit(job, type, data),
    };
    let failure = null;
    let failedEmitted = false;
    let hostBefore = null;
    let slot = false;
    let jobTimer;
    let expired = new Promise(() => {});
    const guard = (fn, ms, label) => {
      let timer;
      const stageTimer = new Promise((_, reject) => { timer = setTimeout(() => reject(new JobError(500, `The ${label} stage timed out.`)), ms); });
      return Promise.race([Promise.resolve().then(fn), stageTimer, expired]).finally(() => clearTimeout(timer));
    };
    const keepContainers = result => { if (Array.isArray(result?.containers)) ctx.containers.push(...result.containers.filter(item => item && typeof item === 'object')); };
    const fail = error => {
      failure ??= error;
      if (!failedEmitted) { failedEmitted = true; setStage(job, 'failed'); }
    };

    try {
      const found = detectType(file, claimedName);
      const tier = sizeTier(file.length);
      const path = pathFor(found, tier);
      const extension = safeExtension(found.claimedExtension);
      ctx.typed = { detectedType: found.detectedType, claimedExtension: extension, path, mismatch: found.mismatch, sizeTier: tier };
      ctx.sizeBytes = file.length;
      ctx.sampleSha256 = sha256(file).digest('hex'); // memory only: dedup within the job (5.4)
      setStage(job, 'typed');
      emit(job, 'typed', {
        ...ctx.typed, species: addResult([], { detectedType: found.detectedType, depth: 'sunlight' })[0].species, label: PATH_LABELS[path],
      });
      await mkdir(jobDir, { recursive: true, mode: 0o755 });
      await writeFile(join(jobDir, 'upload.enc'), seal(key, file), { mode: 0o600 });
      file = null;
      setStage(job, 'queued');
      await acquire();
      slot = true;
      jobTimer = setTimeout(() => abort.abort(), caps.job);
      expired = new Promise((_, reject) => abort.signal.addEventListener('abort', () => reject(new JobError(500, `The job exceeded ${caps.job / 1000} seconds.`))));
      expired.catch(() => {});
      const slotAt = now();
      hostBefore = await hashFile(canaryFile).catch(() => null);

      setStage(job, 'detonating');
      await guard(() => seedHome(ctx), caps.prep, 'detonating');
      const items = [{ index: 0, parent: null, depth: 1, typed: ctx.typed, supported: found.supported }];
      const produced = []; // what the runners mapped, and what the pipeline itself refused to run (5.3)
      const queue = [items[0]];
      const unpacked = { entries: 0, bytes: 0 };
      ctx.budget = { entries: MAX_ENTRIES, bytes: MAX_UNPACKED_BYTES };
      const refuse = (item, reason, detail) => {
        const at = clock().toISOString();
        produced.push(...tagged([{ source: 'static', kind: 'emulation-stopped', detail, at, reason }], item.index));
        return { step: 'run', status: 'skipped', detail };
      };
      while (queue.length) {
        const item = queue.shift();
        const itemCtx = item.index === 0 ? ctx : { ...ctx, itemIndex: item.index, typed: item.typed, item: { from: item.from }, budget: { entries: MAX_ENTRIES - unpacked.entries, bytes: MAX_UNPACKED_BYTES - unpacked.bytes } };
        const kind = runnerKind(item.typed);
        const container = kind === 'zip' || kind === 'eml';
        let refused = null;
        if (item.index > 0 && now() - slotAt + caps.detonate + DETONATE_GRACE_MS > caps.job - Math.min(ITEM_RESERVE_MS, caps.job * 0.4)) refused = refuse(item, 'job-budget', 'Not run: the job time budget was used.');
        else if (container && item.depth > MAX_DEPTH) refused = refuse(item, 'unpack-depth', `Not unpacked: archives nested more than ${MAX_DEPTH} levels deep.`);
        else if (container && item.index > 0 && (unpacked.entries >= MAX_ENTRIES || unpacked.bytes >= MAX_UNPACKED_BYTES)) refused = refuse(item, 'unpack-limit', 'Not unpacked: the 50 entry or 50 MB limit was used.');
        const result = refused ? null : await guard(() => stages.detonate(itemCtx), caps.detonate + DETONATE_GRACE_MS, 'detonating');
        keepContainers(result);
        item.detonation = refused ? undefined : itemCtx.detonation;
        produced.push(...tagged(result?.evidence ?? [], item.index));
        const label = container ? 'Unpacked' : kind ? PATH_LABELS[item.typed.path] : PATH_LABELS.inspect;
        const steps = [{ step: 'identify', status: 'done', detail: `Identified as ${item.typed.detectedType}: ${label}.` }, ...(refused ? [refused] : result?.coverage ?? [])];
        if (refused || Array.isArray(result?.coverage)) emit(job, 'coverage', { item: item.index, parent: item.parent, steps });
        if (!Array.isArray(result?.children)) continue;
        unpacked.entries += result.children.length;
        unpacked.bytes += result.children.reduce((sum, child) => sum + child.size, 0);
        for (const child of result.children) {
          const childFound = detectType(child.head, child.name);
          const childTier = sizeTier(child.size);
          const typed = { detectedType: childFound.detectedType, claimedExtension: safeExtension(childFound.claimedExtension), path: pathFor(childFound, childTier), mismatch: childFound.mismatch, sizeTier: childTier };
          const next = { index: items.length, parent: item.index, depth: item.depth + 1, typed, supported: childFound.supported && childTier !== 'static', from: child.path };
          items.push(next);
          queue.push(next);
        }
      }

      setStage(job, 'collecting');
      const gathered = await guard(async () => {
        const trace = [];
        for (const item of items) {
          if (item.index > 0 && !item.detonation) continue;
          const itemCtx = item.index === 0 ? ctx : { ...ctx, itemIndex: item.index, typed: item.typed, detonation: item.detonation };
          const parsed = await stages.parseTrace(itemCtx);
          trace.push(...tagged(Array.isArray(parsed) ? parsed : [], item.index));
        }
        return { trace, collected: await stages.collect(ctx) };
      }, caps.collect + 3_000 * (items.length - 1), 'collecting');
      keepContainers(gathered.collected);
      ctx.diffSummary = gathered.collected?.diffSummary;
      ctx.staticResults = gathered.collected?.staticResults;
      const at = clock().toISOString();
      const identify = items.flatMap(item => tagged([
        ...(item.typed.mismatch ? [{ source: 'identify', kind: 'type-mismatch', detail: 'The content type differs from the extension.', at, detectedType: item.typed.detectedType, claimedExtension: item.typed.claimedExtension }] : []),
        ...(item.supported ? [] : [{ source: 'identify', kind: 'unsupported-type', detail: 'Type outside the supported set or over 10 MB; inspected only.', at, detectedType: item.typed.detectedType }]),
      ], item.index));
      const { evidence, truncated } = normaliseEvidence([...identify, ...produced, ...gathered.trace, ...(gathered.collected?.evidence ?? [])]);
      ctx.evidence = evidence;
      for (const item of evidence) emit(job, 'evidence', item);
      // One verdict over every item's evidence is the deepest child verdict: depth is the deepest finding of any item (5.3, 6.5).
      // An archive that was unpacked has been run, so a root typed 'inspect' is not inspect-only when a runner handled anything.
      const evaluatedPath = path === 'inspect' && items.some(item => item.detonation?.runnable) ? 'run' : path;
      ctx.verdict = evaluate({ evidence, path: evaluatedPath, complete: !truncated, seedManifest: ctx.seedManifest, canaryTokens: [ctx.canaryToken] });
      for (const id of ctx.verdict.signals) emit(job, 'signal', { id, evidenceIds: [] });
      for (const { id, depth, family, evidenceIds } of ctx.verdict.findings) emit(job, 'finding', { id, depth, family, creature: creatureName(id), evidenceIds });
      if (desktopHub) {
        try {
          await replay.publish(jobId, replay.evidenceToPatches(evidence, { path, label: PATH_LABELS[path] }), { hub: desktopHub });
        } catch (error) {
          log({ job: jobId, error: `replay: ${error?.name ?? 'Error'}` });
        }
      }

      setStage(job, 'analysing', { attempt: 1 });
      ctx.analysis = await guard(() => stages.analyse(ctx), caps.analyse, 'analysing');
      keepContainers(ctx.analysis);
      let stored = 0;
      for (const [name, data] of Object.entries(ctx.analysis.artifacts ?? {})) {
        if (!ARTIFACT_RE.test(name) || !Buffer.isBuffer(data) || stored + data.length > MAX_ARTIFACT_BYTES) continue;
        job.artifacts.set(name, data);
        stored += data.length;
      }

      setStage(job, 'explaining');
      const explanation = await guard(() => stages.explain(ctx), caps.explain, 'explaining');
      ctx.explanation = { text: String(explanation?.text ?? ''), modelAvailable: explanation?.modelAvailable === true };
      emit(job, 'explanation', ctx.explanation);

      setStage(job, 'verdict');
      emit(job, 'verdict', ctx.verdict);
    } catch (error) {
      fail(error);
      log({ job: jobId, error: error instanceof JobError ? error.message : error?.name ?? 'Error' });
    }
    clearTimeout(jobTimer);
    abort.abort();

    try {
      setStage(job, 'tearing_down');
      const removed = await teardown(jobId, { docker, clock }).catch(() => ({ confirmed: false, removedAt: null, errors: ['teardown threw'] }));
      const uploadDeleted = await rm(jobDir, { recursive: true, force: true }).then(() => !existsSync(jobDir), () => false);
      const hostAfter = await hashFile(canaryFile).catch(() => null);
      const hostCanary = compareCanary(hostBefore, hostAfter);
      if (!removed.confirmed || !uploadDeleted) {
        acceptingJobs = false;
        log({ job: jobId, operator: 'teardown unconfirmed; uploads stopped until restart', containersAndVolumes: removed.confirmed, uploadDeleted });
      }
      const receipt = buildReceipt({
        jobId, containers: ctx.containers, teardown: removed, uploadDeleted, hostCanary,
        inference: { provider: 'vultr-serverless-inference', calls: ctx.inferenceCalls, model: env.VULTR_INFERENCE_CODE_MODEL ?? null },
      });
      if (validateReceipt(receipt).ok) emit(job, 'receipt', receipt);
      log({ job: jobId, limitsHit: receipt.limitsHit, teardownConfirmed: removed.confirmed, uploadDeleted, hostCanary });
      if (!failure && !receiptAllowsDone(receipt)) fail(new JobError(500, 'Teardown or the receipt check failed.'));

      if (failure) {
        job.state = 'failed';
        job.error = failure instanceof JobError ? failure.message : 'The job failed.';
        emit(job, 'error', { message: job.error });
      } else {
        const attempts = (ctx.analysis.attempts ?? []).map(attempt => ({ ...attempt }));
        if (ctx.analysis.scriptOk && attempts.length) attempts.at(-1).artifacts = [...job.artifacts.keys()];
        job.report = {
          jobId,
          file: { detectedType: ctx.typed.detectedType, claimedExtension: ctx.typed.claimedExtension, path: ctx.typed.path, sizeBytes: ctx.sizeBytes },
          verdict: ctx.verdict, evidence: ctx.evidence, analysis: { attempts }, explanation: ctx.explanation.text, receipt,
        };
        addResult(pending, { detectedType: ctx.typed.detectedType, depth: ctx.verdict.depth, findings: ctx.verdict.findings });
        setStage(job, 'done');
        emit(job, 'report', job.report);
      }
    } finally {
      job.finished = true;
      job.finishedAt = now();
      for (const listener of job.listeners) listener(null);
      job.listeners.clear();
      if (slot) release();
      inFlight -= 1;
    }
  }

  /** Accepts one upload (already size-capped by the caller). Returns `{jobId, token}`; throws JobError 503, 429, 413 or 400. */
  function submit({ file, claimedName = '', ip = '' }) {
    const refusal = admit(ip);
    if (refusal) throw new JobError(refusal.status, refusal.message);
    if (!Buffer.isBuffer(file) || file.length === 0) throw new JobError(400, 'A non-empty file is required.');
    if (sizeTier(file.length) === 'reject') throw new JobError(413, 'The file is over 100 MB.');
    const at = now();
    hits.set(ip, [...recent(hits.get(ip) ?? [], HOUR_MS, at), at]);
    dayHits.push(at);
    const token = randomBytes(32).toString('base64url');
    const job = {
      id: `j-${randomBytes(8).toString('hex')}`, tokenDigest: sha256(token).digest(), state: 'received', seq: 0, events: [], listeners: new Set(),
      artifacts: new Map(), report: null, error: null, finished: false, finishedAt: null, startedAt: at,
    };
    jobs.set(job.id, job);
    inFlight += 1;
    setStage(job, 'received');
    const run = processJob(job, file, claimedName).catch(error => log({ job: job.id, error: error?.name ?? 'Error' })).finally(() => active.delete(run));
    active.add(run);
    return { jobId: job.id, token };
  }

  async function housekeeping() {
    const result = await reap(REAP_MAX_AGE_MS, { docker, clock }).catch(error => ({ removed: { containers: [], volumes: [], logs: [] }, errors: [error?.name ?? 'Error'] }));
    log({ reaper: true, containers: result.removed.containers.length, volumes: result.removed.volumes.length, logs: result.removed.logs.length, errors: result.errors.length });
    const at = now();
    for (const [id, job] of jobs) if (job.finished && at - job.finishedAt > JOB_TTL_MS) jobs.delete(id);
    for (const [ip, list] of hits) {
      const kept = recent(list, HOUR_MS, at);
      if (kept.length) hits.set(ip, kept); else hits.delete(ip);
    }
    return result;
  }

  function applyPending() {
    try {
      applyBatch(oceanState, pending);
      saveState(oceanFile, oceanState);
    } catch (error) {
      log({ error: `ocean batch: ${error?.name ?? 'Error'}` });
    }
    batchAt = clock().toISOString();
  }

  return {
    get acceptingJobs() { return acceptingJobs; },
    get enabled() { return enabled; },
    health: () => ({ acceptingJobs, queueDepth: waiters.length }),
    admit,
    submit,
    applyPending,
    reapOnce: housekeeping,
    oceanView: () => publicView(oceanState, batchAt),
    getJob: id => jobs.get(id) ?? null,
    artifact: (job, name) => job.artifacts.get(name) ?? null,
    /** Constant-time check of a presented bearer token against the job's digest. */
    authorise: (job, token) => typeof token === 'string' && timingSafeEqual(sha256(token).digest(), job.tokenDigest),
    status: job => ({ jobId: job.id, state: job.state, ...(job.report ? { report: job.report } : {}), ...(job.error ? { error: job.error } : {}) }),
    /** Events after `afterId`, then live ones through `listener`; `listener(null)` means the job ended. Returns an unsubscribe. */
    subscribe(job, afterId, listener) {
      for (const record of job.events) if (record.id > afterId) listener(record);
      if (job.finished) { listener(null); return () => {}; }
      job.listeners.add(listener);
      return () => job.listeners.delete(listener);
    },
    idle: async () => { while (active.size) await Promise.all([...active]); },
    /** Reaper pass at start; uploads open only if it was clean (7.4). Then the reaper and the ocean batch run on timers. */
    async start() {
      await rm(jobsDir, { recursive: true, force: true });
      await mkdir(jobsDir, { recursive: true, mode: 0o755 });
      if (!existsSync(canaryFile)) await writeFile(canaryFile, randomBytes(32), { mode: 0o600 });
      const first = await housekeeping();
      acceptingJobs = first.errors.length === 0;
      timers = [setInterval(housekeeping, reaperIntervalMs), setInterval(applyPending, batchIntervalMs)];
      for (const timer of timers) timer.unref();
      log({ started: true, acceptingJobs });
    },
    stop() { timers.forEach(clearInterval); timers = []; },
  };
}
