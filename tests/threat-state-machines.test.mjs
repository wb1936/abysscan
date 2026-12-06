// The implicit state machines of threat search: how long a miss is remembered, and how the ocean show follows a build that
// stalls, is forgotten by a restarted server, or loses its connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createThreatStore } from '../backend/threats/store.mjs';
import { threatSource } from '../ui/job/threat-source.mjs';

test('a match is remembered a day; a miss only five minutes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'threat-store-'));
  try {
    let at = 1_000_000;
    const store = createThreatStore({ dir, now: () => at });
    store.saveDecision('zeus', { status: 'matched' });
    store.saveDecision('binance', { status: 'no-match' });
    store.saveDecision('weird', { status: 'refused' });
    store.saveDecision('build', { status: 'declined' });
    at += 4 * 60 * 1000;
    assert.ok(store.decision('binance') && store.decision('weird'), 'still cached after 4 minutes');
    at += 2 * 60 * 1000;
    assert.equal(store.decision('binance'), null, 'a miss expires after 5 minutes');
    assert.equal(store.decision('weird'), null);
    assert.ok(store.decision('zeus') && store.decision('build'), 'a match and a decline last');
    at += 24 * 60 * 60 * 1000;
    assert.equal(store.decision('zeus'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Drives threatSource with a scripted server. replies: a status object, 'down' (network error) or a number (http status).
async function run(replies, { deadlineMs, requestTimeoutMs, signal } = {}) {
  const events = [];
  const posts = [];
  let call = 0;
  const fetchImpl = async (url, init) => {
    if (init?.method === 'POST') { posts.push(url); return { ok: true, status: 202, json: async () => ({}) }; }
    const reply = replies[Math.min(call++, replies.length - 1)];
    if (reply === 'down') throw new TypeError('network');
    if (reply === 'stall') return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    if (reply === 'body-stall') return { ok: true, status: 200, json: () => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })) };
    if (typeof reply === 'number') return { ok: reply < 400, status: reply, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => reply };
  };
  const source = threatSource({ threatId: 'r-test', fetchImpl, pollMs: 1, deadlineMs, requestTimeoutMs });
  let failure = null;
  await source.stream(e => events.push(e), signal).catch(error => { failure = error; });
  return { events, posts, failure, names: events.map(e => e.event), get calls() { return call; } };
}
const base = { run: 'fish-r-test', family: 'intrusion', depth: 'abyss', sources: [], name: 'Test' };

test('a build that finishes plays through to the verdict', async () => {
  const { names, failure } = await run([{ ...base, stage: 'researching' }, { ...base, stage: 'writing' }, { ...base, stage: 'ready', findingId: 'f1', creature: { name: 'x' } }]);
  assert.equal(failure, null);
  assert.ok(names.includes('verdict') && names.at(-1) === 'threat');
});

test('a transient failure on the first status poll is retried', async () => {
  const { names, failure } = await run([503, { ...base, stage: 'ready', findingId: 'f1', creature: { name: 'x' } }]);
  assert.equal(failure, null);
  assert.ok(names.includes('verdict'));
});

test('status polls that fail after the show starts are retried, not fatal', async () => {
  const { names, failure } = await run([{ ...base, stage: 'researching' }, 'down', 503, 'down', { ...base, stage: 'ready', findingId: 'f1', creature: { name: 'x' } }]);
  assert.equal(failure, null);
  assert.ok(names.includes('verdict'));
});

test('a stalled fetch is aborted at its request timeout and the next poll can recover', async () => {
  const { names, failure, calls } = await run(['stall', { ...base, stage: 'ready', findingId: 'f1', creature: { name: 'x' } }], { deadlineMs: 1000, requestTimeoutMs: 15 });
  assert.equal(failure, null);
  assert.equal(calls, 2);
  assert.ok(names.includes('verdict'));
});

test('a stalled status body cannot outlive the overall deadline', async () => {
  const { failure } = await run(['body-stall'], { deadlineMs: 35, requestTimeoutMs: 1000 });
  assert.match(failure.message, /deadline exceeded/);
});

test('a genuine 404 after the show starts is terminal', async () => {
  const { events, calls } = await run([{ ...base, stage: 'researching' }, 404]);
  assert.equal(calls, 2);
  assert.equal(events.at(-1).data.stage, 'failed');
  assert.match(events.at(-2).data.message, /no longer available/);
});

test('closing during a pending status request aborts it and emits no late events', { timeout: 1000 }, async () => {
  const controller = new AbortController();
  let requestStarted;
  const started = new Promise(resolve => { requestStarted = resolve; });
  let requestSignal;
  const events = [];
  const source = threatSource({ threatId: 'r-test', fetchImpl: async (_url, init) => {
    requestSignal = init.signal;
    requestStarted();
    return new Promise(() => {});
  } });
  const streaming = source.stream(event => events.push(event), controller.signal);
  await started;
  controller.abort();
  await streaming;
  assert.equal(requestSignal.aborted, true);
  assert.deepEqual(events, []);
});

test('a stalled recovery POST is timed out and does not strand the show', { timeout: 1000 }, async () => {
  let calls = 0;
  let recoverySignal;
  const events = [];
  const fetchImpl = async (_url, init) => {
    if (init.method === 'POST') {
      recoverySignal = init.signal;
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    }
    calls += 1;
    return { ok: true, status: 200, json: async () => ({ ...base, stage: calls === 1 ? 'researching' : 'idle' }) };
  };
  const source = threatSource({ threatId: 'r-test', fetchImpl, pollMs: 1, deadlineMs: 1000, requestTimeoutMs: 15 });
  await source.stream(event => events.push(event));
  assert.equal(recoverySignal.aborted, true);
  assert.equal(events.at(-1).data.stage, 'failed');
  assert.match(events.at(-2).data.message, /interrupted/);
});

test('closing during recovery POST aborts it without polling or emitting later events', { timeout: 1000 }, async () => {
  const controller = new AbortController();
  let recoveryStarted;
  const started = new Promise(resolve => { recoveryStarted = resolve; });
  let calls = 0;
  let recoverySignal;
  const events = [];
  const fetchImpl = async (_url, init) => {
    calls += 1;
    if (init.method === 'POST') {
      recoverySignal = init.signal;
      recoveryStarted();
      return new Promise(() => {});
    }
    const stage = calls === 1 ? 'researching' : 'idle';
    return { ok: true, status: 200, json: async () => ({ ...base, stage }) };
  };
  const source = threatSource({ threatId: 'r-test', fetchImpl, pollMs: 1 });
  const streaming = source.stream(event => events.push(event), controller.signal);
  await started;
  const atAbort = calls;
  controller.abort();
  await streaming;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(recoverySignal.aborted, true);
  assert.equal(calls, atAbort, 'no status poll follows the aborted recovery request');
  assert.equal(events.at(-1)?.event === 'error', false);
});

test('a connection that stays down ends the show with a message, not a silent stall', async () => {
  const { events, failure } = await run([{ ...base, stage: 'researching' }, 'down']);
  assert.equal(failure, null);
  assert.equal(events.at(-1).data.stage, 'failed');
  assert.match(events.at(-2).data.message, /connection to the server was lost/);
});

test('the status failing before the show has begun still throws, so the page can report it', async () => {
  const { failure } = await run([404]);
  assert.match(failure.message, /404/);
});

test('a build the restarted server forgot (status idle) is started once more, then given up on', async () => {
  const forgotten = await run([{ ...base, stage: 'researching' }, { ...base, stage: 'idle' }]);
  assert.deepEqual(forgotten.posts, ['/api/threats/create'], 'create is posted exactly once');
  assert.match(forgotten.events.at(-2).data.message, /interrupted/);
  const recovered = await run([{ ...base, stage: 'researching' }, { ...base, stage: 'idle' }, { ...base, stage: 'idle' }, { ...base, stage: 'idle' }, { ...base, stage: 'idle' }, { ...base, stage: 'writing' }, { ...base, stage: 'ready', findingId: 'f1', creature: { name: 'x' } }]);
  assert.equal(recovered.posts.length, 1);
  assert.ok(recovered.names.includes('verdict'));
});

test('a build that never finishes is given up on at the deadline', async () => {
  const { events } = await run([{ ...base, stage: 'writing' }], { deadlineMs: 30 });
  assert.equal(events.at(-1).data.stage, 'failed');
  assert.match(events.at(-2).data.message, /too long/);
});
