// The program layer (docs/desktop-parity/PROGRAMS.md): file types, hidden extensions, prompts, program windows and
// dialogs live in the shared world, so both shells show the same thing and a scene can follow the trainee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compileScene } from '../backend/detonation/fish-scenes.mjs';

const M = createRequire(import.meta.url)('../ui/desktop/world-model.js');
const seed = JSON.parse(readFileSync(new URL('../data/desktop-world-seed.json', import.meta.url), 'utf8'));
const NOW = Date.parse('2026-11-02T10:00:00Z');

const file = (id, name, extra = {}) => ({ id, parentId: 'downloads', name, kind: 'file', mime: 'application/octet-stream', size: 1024, modified: '2026-11-02T09:00:00Z', trashed: false, ...extra });
function world() {
  const w = { ...M.createWorld(seed), phase: 'desktop' };
  w.fs.nodes['f-inv'] = file('f-inv', 'invoice.pdf.exe', { icon: 'pdf', program: 'trojan' });
  w.fs.nodes['f-pdf'] = file('f-pdf', 'report.pdf');
  w.fs.nodes['f-dll'] = file('f-dll', 'helper.dll');
  w.fs.nodes['f-bare'] = file('f-bare', 'setup.exe');
  w.data.views = { wiz: { layout: 'wizard', title: 'Setup', pages: [{ heading: 'One' }, { heading: 'Two' }] } };
  w.data.programs = {
    trojan: { name: 'invoice.pdf', publisher: null, signed: false, prompts: ['open-warning', 'elevation'],
      process: { name: 'svc.exe', cpu: 4, mem: 30, parent: 'winlogon.exe' }, startup: { name: 'Svc', command: 'svc.exe' }, selfDelete: true },
    setup: { name: 'Setup', publisher: 'Example Ltd', signed: true, prompts: [], view: 'wiz' },
    caught: { name: 'Bad', publisher: null, signed: false, prompts: [], detected: 'Trojan:Win32/Example' },
  };
  return w;
}
function step(w, intent) {
  const result = M.applyIntent(w, intent, NOW);
  assert.equal(result.ok, true, `${intent.kind}: ${result.reason}`);
  assert.equal(M.validate(result.world).ok, true);
  return result;
}

test('file types: Windows hides known extensions, macOS hides only .app; a disguised program keeps its disguise icon', () => {
  const w = world();
  assert.equal(M.fileTypeOf(w.fs.nodes['f-inv']).type, 'program');
  assert.equal(M.fileTypeOf(w.fs.nodes['f-pdf']).type, 'pdf');
  assert.equal(M.displayName(w.fs.nodes['f-inv'], 'windows'), 'invoice.pdf');
  assert.equal(M.displayName(w.fs.nodes['f-inv'], 'macos'), 'invoice.pdf.exe');
  assert.equal(M.displayName({ name: 'Notes.app', kind: 'file' }, 'macos'), 'Notes');
  assert.equal(M.iconTypeOf(w.fs.nodes['f-inv']), 'pdf');
  assert.equal(M.iconTypeOf(w.fs.nodes['f-dll']), 'library');
  // File name extensions on (Explorer's toggle, Finder's View menu): the real ending shows.
  assert.equal(M.displayName(w.fs.nodes['f-inv'], 'windows', true), 'invoice.pdf.exe');
  const on = M.applyIntent(w, { kind: 'set-sys', patch: { showExtensions: true } }, NOW);
  assert.equal(on.ok, true);
  assert.equal(on.world.sys.showExtensions, true);
});

test('opening a disguised program walks its prompts, then runs it: process, start-up entry, self-delete', () => {
  let r = step(world(), { kind: 'open-file', fileId: 'f-inv' });
  assert.deepEqual(r.forward, { kind: 'program-prompt', programId: 'trojan', fileId: 'f-inv' });
  assert.equal(r.world.dialogs[0].kind, 'open-warning');
  r = step(r.world, { kind: 'dialog-answer', id: r.world.dialogs[0].id, answer: 'run' });
  assert.equal(r.world.dialogs[0].kind, 'elevation', 'the second prompt follows the first');
  r = step(r.world, { kind: 'dialog-answer', id: r.world.dialogs[0].id, answer: 'run' });
  assert.deepEqual(r.forward, { kind: 'program-run', programId: 'trojan', fileId: 'f-inv' });
  assert.equal(r.world.dialogs, undefined);
  assert.ok(r.world.data.processes.some(item => item.name === 'svc.exe' && item.parent === 'winlogon.exe'));
  assert.ok(r.world.data.startup.some(item => item.name === 'Svc'));
  assert.equal(r.world.fs.nodes['f-inv'].trashed, true);
});

test('cancel stops a program; a detected program raises the antivirus dialog and can be quarantined', () => {
  let r = step(world(), { kind: 'open-file', fileId: 'f-inv' });
  r = step(r.world, { kind: 'dialog-answer', id: r.world.dialogs[0].id, answer: 'cancel' });
  assert.equal(r.forward.kind, 'program-cancelled');
  assert.equal(r.world.data.processes?.some(item => item.name === 'svc.exe') ?? false, false);
  const w = world();
  w.fs.nodes['f-bare'].program = 'caught';
  r = step(w, { kind: 'open-file', fileId: 'f-bare' });
  assert.equal(r.world.dialogs[0].kind, 'detected');
  r = step(r.world, { kind: 'dialog-answer', id: r.world.dialogs[0].id, answer: 'trash' });
  assert.equal(r.world.fs.nodes['f-bare'].trashed, true);
});

test('files without a scene program still open the way the OS would', () => {
  let r = step(world(), { kind: 'open-file', fileId: 'f-pdf' });
  const pdf = r.world.windows.at(-1);
  assert.equal(pdf.app, 'program', 'a PDF opens read-only, not in a text editor');
  assert.equal(r.world.data.views[pdf.payload.view].layout, 'document');
  r = step(world(), { kind: 'open-file', fileId: 'f-dll' });
  assert.equal(r.world.dialogs[0].kind, 'cant-open');
  r = step(world(), { kind: 'open-file', fileId: 'f-bare' });
  assert.equal(r.world.dialogs[0].kind, 'open-warning', 'a downloaded program warns even with no scene behaviour');
  r = step(world(), { kind: 'file-properties', fileId: 'f-inv' });
  assert.equal(r.world.dialogs[0].kind, 'properties');
});

test('a program window pages through its view and closes with done', () => {
  const w = world();
  w.fs.nodes['f-bare'].program = 'setup';
  let r = step(w, { kind: 'open-file', fileId: 'f-bare' });
  const win = r.world.windows.at(-1);
  assert.deepEqual(win.payload, { view: 'wiz' });
  r = step(r.world, { kind: 'view-action', windowId: win.id, action: 'next' });
  assert.deepEqual(r.forward, { kind: 'view-page', view: 'wiz', page: 1 });
  assert.deepEqual(r.world.windows.find(item => item.id === win.id).payload, { view: 'wiz', page: 1 });
  r = step(r.world, { kind: 'view-action', windowId: win.id, action: 'done' });
  assert.deepEqual(r.forward, { kind: 'view-done', view: 'wiz' });
  assert.equal(r.world.windows.some(item => item.id === win.id), false);
});

test('the world refuses malformed programs, views and dialogs', () => {
  const bad = [
    w => { w.data.programs.trojan.prompts = ['click-yes']; },
    w => { w.data.views.wiz.layout = 'iframe'; },
    w => { w.fs.nodes['f-inv'].icon = 'banana'; },
    w => { w.dialogs = [{ id: 'd1', kind: 'password-prompt' }]; },
    w => { w.windows.push({ id: 'w-x', app: 'program', payload: { view: 'missing' }, mode: 'normal', rect: [10, 10, 300, 200] }); w.order.push('w-x'); },
  ];
  for (const edit of bad) {
    const w = world();
    edit(w);
    assert.equal(M.validate(w).ok, false, edit.toString());
  }
  assert.equal(M.validate(world()).ok, true);
});

test('scene scripts declare programs and views, and a step can wait for the trainee', () => {
  const { guide } = compileScene([
    'about', '  | x',
    'view wiz wizard', '  title Setup', '  page', '  heading One', '  page', '  heading Two',
    'program trojan invoice.pdf', '  publisher none', '  prompt open-warning', '  process svc.exe', '  view wiz',
    'step Mail', '  | t',
    'file Downloads/invoice.pdf.exe', '  icon pdf', '  program trojan',
    'step Warn', '  when prompt trojan', '  | u',
    'open Downloads/invoice.pdf.exe',
    'step Run', '  when run trojan', '  | v',
    'answer run',
  ].join('\n'));
  assert.equal(guide.steps.length, 3);
  assert.deepEqual(guide.steps[1].when, { kind: 'prompt', ref: 'trojan' });
  assert.equal(guide.steps[1].patch.dialogs?.[0]?.kind, 'open-warning');
  assert.throws(() => compileScene('about\n  | x\nprogram p P\n  prompt click-yes'), /prompt is one of/);
});

test('a web page can carry injected sections, adware toolbars, a certificate issuer and a browser warning', () => {
  const { guide } = compileScene([
    'about', '  | x',
    'step Bank', '  look the fields', '  | t',
    'page bank bank.example/login', '  title Bank', '  toolbar SearchBar', '  issuer Superfish, Inc.', '  | Sign in.',
    '  section For your security', '  tone injected', '  row Card PIN = ••••', '  | Added text.', '  button Continue',
    'page warn bank.example/x', '  title Warn', '  warning cert', '  | Body.',
    'open bank',
  ].join('\n'));
  const pages = guide.steps[0].patch.data.web.pages;
  assert.equal(pages.bank.body, 'Sign in.');
  assert.deepEqual(pages.bank.sections, [{ heading: 'For your security', tone: 'injected', rows: [['Card PIN', '••••']], text: 'Added text.' }]);
  assert.deepEqual(pages.bank.toolbars, ['SearchBar']);
  assert.equal(pages.bank.issuer, 'Superfish, Inc.');
  assert.equal(pages.bank.choices[0].label, 'Continue');
  assert.equal(pages.warn.warning, 'cert');
  assert.throws(() => compileScene('about\n  | x\npage p a.example/x\n  title T\n  warning scary'), /warning is cert, deceptive or malware/);
});

test('a step can wait for a scene web page button: when choose <page> [n]', () => {
  const { guide } = compileScene([
    'about', '  | x',
    'step Page', '  | t',
    'page login bank.example/login', '  title Bank', '  | Sign in.', '  button Sign in', '  button Cancel',
    'open login',
    'step Signed', '  when choose login', '  | u',
    'step Cancelled', '  when choose login 2', '  | v',
  ].join('\n'));
  assert.deepEqual(guide.steps[1].when, { kind: 'choose', ref: 'login-1' });
  assert.deepEqual(guide.steps[2].when, { kind: 'choose', ref: 'login-2' });
  assert.throws(() => compileScene('about\n  | x\nstep A\n  when choose nowhere\n  | t'), /page id defined earlier/);
});

test('scene open follows the OS: a one-window app is brought forward, not opened twice', () => {
  const { guide } = compileScene([
    'about', '  | x',
    'step One', '  | t', 'open taskmanager',
    'step Two', '  | u', 'open taskmanager',
  ].join('\n'));
  // Step two changes no window list at all (the patch only carries what changed), or keeps one Task Manager.
  assert.equal((guide.steps[1].patch.windows ?? guide.steps[0].patch.windows).filter(win => win.app === 'taskmanager').length, 1);
});

test('scene paths may hold spaces; a renamed photo becomes a script; a full-screen view clears OS dialogs', () => {
  const { guide } = compileScene([
    'about', '  | x',
    'view boot screen', '  title Repairing', '  | CHKDSK',
    'step One', '  | t',
    'file Downloads/Install Flash Player.pkg',
    'file Documents/locked report.docx', '  | text',
    'encrypt Documents',
    'open Documents/locked report.docx',
    'step Two', '  | u',
    'show boot',
  ].join('\n'));
  const nodes = Object.values(guide.steps[0].patch.fs.nodes);
  assert.ok(nodes.some(node => node?.name === 'Install Flash Player.pkg'));
  assert.equal(guide.steps[0].patch.dialogs?.[0]?.kind, 'cant-open');
  assert.deepEqual(guide.steps[1].patch.dialogs, [], 'the boot screen replaces the dialog');
  const renamed = compileScene(['about', '  | x', 'step A', '  | t', 'file Pictures/holiday.png', 'rename Pictures/holiday.png holiday.png.vbs'].join('\n'));
  const pic = Object.values(renamed.guide.steps[0].patch.fs.nodes).find(node => node?.name === 'holiday.png.vbs');
  assert.equal(pic.mime, 'application/octet-stream', 'no photo thumbnail for a script');
});
