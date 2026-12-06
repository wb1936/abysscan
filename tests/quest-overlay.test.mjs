import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const UI = createRequire(import.meta.url)('../ui/desktop/program-ui.js');

test('the keylogger network mark scales clearly at low and high effects', () => {
  let style;
  const doc = { getElementById: () => null, createElement: () => (style = {}), head: { append: node => { style = node; } } };
  UI.injectStyles(doc);
  assert.ok(style.textContent.includes('html[data-ocean-fx=low] .oql-net svg{width:18px;height:18px}'));
  assert.ok(style.textContent.includes('html[data-ocean-fx=high] .oql-net svg{width:20px;height:20px}'));
  assert.ok(style.textContent.includes('@media (prefers-reduced-motion:reduce){.ocean-cue,.oql-net{animation:none!important}}'));
});

test('quest overlay can cue and flag archive folders as filesystem nodes', () => {
  const keys = UI.candidateKeys({
    fs: { nodes: {
      archive: { id: 'archive', kind: 'folder', trashed: false, archive: 'zip' },
      payload: { id: 'payload', kind: 'file', trashed: false },
      deleted: { id: 'deleted', kind: 'folder', trashed: true },
      applications: { id: 'applications', kind: 'app', trashed: false },
    } },
  });

  assert.ok(keys.includes('file:archive'), 'outer ZIP folder has an ocean key');
  assert.ok(keys.includes('file:payload'), 'the nested executable keeps its distinct key');
  assert.ok(!keys.includes('file:deleted'), 'trashed nodes are not candidates');
  assert.ok(!keys.includes('file:applications'), 'app nodes are not file candidates');
});
