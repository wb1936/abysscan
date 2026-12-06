import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cachedQuest, checkQuest, createQuestWriter, questDirectory, questKey, questMessages, sceneOf, writeQuest } from '../backend/detonation/quest-writer.mjs';
import { fishOfRun } from '../backend/detonation/fish-replays.mjs';
import { sceneSource } from '../backend/detonation/fish-scenes.mjs';

const fish = fishOfRun('fish-f-keylog-exe', []);
// A stub model: replies in order, recording what it was asked.
const stub = replies => ({ asked: [], available: () => true, async complete(messages) { this.asked.push(messages.map(m => m.content)); return replies.shift(); } });
// A scratch folder; only the one file a test can write is removed, then the empty folder.
const scratch = () => mkdtempSync(join(tmpdir(), 'quests-'));
const cleanUp = dir => { const file = join(dir, 'keylog-exe.scene'); if (existsSync(file)) unlinkSync(file); rmdirSync(dir); };

test('the cache defaults to the existing writable data directory and accepts an explicit override', () => {
  const dataDir = scratch();
  try {
    assert.equal(questDirectory({ DETONATION_DATA_DIR: dataDir }), join(dataDir, 'generated-quests'));
    const override = join(dataDir, 'custom-quests');
    assert.equal(questDirectory({ DETONATION_DATA_DIR: dataDir, GENERATED_QUEST_DIR: override }), override);
  } finally { rmdirSync(dataDir); }
});

test('the writer uses the cache path from its environment', async () => {
  const dataDir = scratch();
  const dir = join(dataDir, 'custom-quests');
  try {
    const writer = createQuestWriter({
      client: stub([sceneSource('coinhive')]), env: { QUEST_WRITER_ENABLED: 'true', DETONATION_DATA_DIR: dataDir, GENERATED_QUEST_DIR: dir }, logger: () => {},
    });
    const result = await writer.request(fish);
    assert.equal(result.ok, true, result.problems.join('; '));
    assert.ok(existsSync(join(dir, 'keylog-exe.scene')));
  } finally {
    if (existsSync(dir)) cleanUp(dir);
    rmdirSync(dataDir);
  }
});

test('a quest is written per kind of upload, from the quest rules, the language, the reference quest and the facts', () => {
  assert.equal(questKey(fish), 'keylog-exe');
  assert.equal(questKey(fishOfRun('fish-s-twilight-exe', [])), null, 'school fish keep the generated illustration');
  const [system, user] = questMessages(fish);
  assert.match(system.content, /=== QUESTS\.md/);
  assert.match(system.content, /=== Reference quest: zeus\.scene ===[\s\S]*story/);
  assert.match(user.content, /type "\.exe" whose behaviour is "keylog"/);
  assert.match(user.content, /^os (windows|macos)$/m, 'the fallback scene is the facts');
});

test('a reply that fails the checks is sent back with its problems; a passing one is cached and served', async () => {
  const dir = scratch();
  try {
    const client = stub(['```\nos windows\nabout\n  | no steps\n```', `Here it is:\n${sceneSource('coinhive')}`]);
    const result = await writeQuest(fish, { client, dir });
    assert.equal(result.ok, true, result.problems.join('; '));
    assert.equal(result.attempts, 2);
    assert.match(client.asked[1].at(-1), /fails these checks/, 'the repair names the problems');
    assert.ok(cachedQuest(fish, dir).includes('story'));
    assert.equal(checkQuest(sceneOf(readFileSync(join(dir, 'keylog-exe.scene'), 'utf8')), fish).length, 0);
    const again = await writeQuest(fish, { client: stub([]), dir });
    assert.equal(again.cached, true, 'a cached quest costs no call');
    assert.equal(createQuestWriter({ client: stub([]), env: { QUEST_WRITER_ENABLED: 'true' }, dir }).request(fish), null, 'a passing cache starts no background job');
  } finally { cleanUp(dir); }
});

test('generated quests meet the size, step-count and hard/soft flag parts of the brief', () => {
  const passing = sceneSource('coinhive');
  assert.deepEqual(checkQuest(passing, fish), []);
  assert.ok(checkQuest(sceneSource('zeus'), fish).some(problem => /at most 12 steps/.test(problem)));
  assert.ok(checkQuest(passing.replace('flag hard page courier-10', 'flag soft page courier-10'), fish).some(problem => /at least 4 hard flags/.test(problem)));
  assert.ok(checkQuest(passing.replace('flag soft section courier-10 1', 'flag hard section courier-10 1'), fish).some(problem => /at least 1 soft flag/.test(problem)));
  assert.ok(checkQuest(`${passing}\\n# ${'x'.repeat(16_001)}`, fish).some(problem => /16000 characters/.test(problem)));
});

test('an invalid cached quest does not block background regeneration', async () => {
  const dir = scratch();
  try {
    writeFileSync(join(dir, 'keylog-exe.scene'), sceneSource('zeus'));
    const client = stub([sceneSource('coinhive')]);
    const writer = createQuestWriter({ client, env: { QUEST_WRITER_ENABLED: 'true' }, dir, logger: () => {} });
    const job = writer.request(fish);
    assert.ok(job, 'an invalid cache starts a replacement job');
    const result = await job;
    assert.equal(result.ok, true, result.problems.join('; '));
    assert.equal(result.attempts, 1);
    assert.equal(checkQuest(cachedQuest(fish, dir), fish).length, 0);
  } finally { cleanUp(dir); }
});

test('a cache write failure resolves safely and does not leave a background job running', async () => {
  const dir = scratch();
  const blocker = join(dir, 'not-a-directory');
  writeFileSync(blocker, 'file');
  try {
    const writer = createQuestWriter({ client: stub([sceneSource('coinhive')]), env: { QUEST_WRITER_ENABLED: 'true' }, dir: join(blocker, 'child'), logger: () => {} });
    const result = await writer.request(fish);
    assert.equal(result.ok, false);
    assert.match(result.problems[0], /^cache: [A-Z_]+$/);
    assert.deepEqual(writer.running, []);
  } finally { unlinkSync(blocker); cleanUp(dir); }
});

test('a model that never passes gives up after the attempts; nothing is cached; the writer is off by default', async () => {
  const dir = scratch();
  try {
    const result = await writeQuest(fish, { client: stub(['nope', 'nope', 'nope']), dir, attempts: 3 });
    assert.equal(result.ok, false);
    assert.equal(cachedQuest(fish, dir), null);
    assert.equal(createQuestWriter({ client: stub([]), env: {}, dir }).request(fish), null, 'QUEST_WRITER_ENABLED is required');
    const unavailable = await writeQuest(fish, { client: { available: () => false }, dir });
    assert.deepEqual(unavailable.problems, ['inference unavailable']);
  } finally { cleanUp(dir); }
});
