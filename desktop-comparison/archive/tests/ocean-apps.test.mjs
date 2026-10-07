import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const model = createRequire(import.meta.url)('../ui/desktop/desktop-model.js');
const read = name => readFileSync(new URL(`../desktop-comparison/previews/${name}`, import.meta.url), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

// Hand-rolled DOM: the tree, attributes, dataset, style and click events OceanApps touches.
function createDom() {
  const split = value => String(value).split(/\s+/).filter(Boolean);
  const asNode = item => (typeof item === 'string' ? { tagName: '#text', textContent: item, children: [] } : item);
  const makeNode = tag => {
    const node = {
      tagName: tag.toUpperCase(), children: [], attrs: {}, dataset: {}, listeners: {}, className: '', textContent: '', innerHTML: '',
      disabled: false, hidden: false, type: '', tabIndex: 0, id: '', src: '', alt: '',
      style: { setProperty(name, value) { this[name] = value; } },
      classList: { add: (...names) => { node.className = [...new Set([...split(node.className), ...names])].join(' '); } },
      setAttribute(name, value) { node.attrs[name] = String(value); },
      getAttribute: name => node.attrs[name] ?? null,
      append(...items) { node.children.push(...items.map(asNode)); },
      prepend(...items) { node.children.unshift(...items.map(asNode)); },
      addEventListener(type, fn) { (node.listeners[type] ||= []).push(fn); },
      click() { for (const fn of node.listeners.click ?? []) fn({ detail: 1 }); },
    };
    return node;
  };
  const head = makeNode('head');
  const document = { createElement: makeNode, getElementById: () => null, head };
  return { window: { document, requestAnimationFrame: () => 0 }, document };
}

function loadApps() {
  const { window, document } = createDom();
  const context = vm.createContext({ window, document, requestAnimationFrame: window.requestAnimationFrame, Date });
  vm.runInContext(read('ocean-apps.js'), context, { filename: 'ocean-apps.js' });
  const scenes = vm.createContext({ window: {} });
  vm.runInContext(read('ocean-scenes.js'), scenes, { filename: 'ocean-scenes.js' });
  return { apps: window.OceanApps, scenes: scenes.window.OceanScenes, document };
}

const { apps, scenes } = loadApps();
const walk = (node, out = []) => { out.push(node); for (const child of node.children) walk(child, out); return out; };
const texts = node => walk(node).map(item => item.textContent).filter(Boolean);
const buttons = node => walk(node).filter(item => item.tagName === 'BUTTON');
const buttonLabelled = (node, label) => buttons(node).find(item => item.textContent === label);
const hasClass = (node, name) => node.className.split(/\s+/).includes(name);

const profile = { id: 'deception-abyss', familyId: 'deception', depthId: 'abyss', family: 'Deception', depth: 'Abyss', creature: 'Test creature', action: 'approve a request' };
const winRec = (app, contentStepId) => ({ id: `w-${app}`, app, contentStepId, mode: 'normal', bounds: { x: 90, y: 50, w: 780, h: 480 }, folderId: null, selectedEntryId: null, tabId: app === 'browser' ? 'tab-1' : null });

// Renders one window against a real model state that stands on `stepId`; returns the node and the intents its buttons emit.
function renderStep(stepId, { os = 'win', scene = scenes.get('deception-abyss', { name: 'Business email compromise', year: 2013 }), profileId = 'deception-abyss', patch } = {}) {
  const run = model.createState({ ...profile, id: profileId }, plain(scene), { runId: `apps-run-${stepId}`.slice(0, 32) });
  const state = plain(run);
  state.auth = 'desktop';
  state.scene = { ...state.scene, phase: 'action', stepId };
  patch?.(state);
  const step = scene.steps.find(item => item.id === stepId);
  const intents = [];
  const win = winRec(step.app, stepId);
  const node = apps.render({ window: win, state, scene, profile: { ...profile, id: profileId }, creatureSrc: null, os, reducedMotion: false, proofAvailable: true, intent: intent => intents.push(plain(intent)), notification: () => null });
  return { node, intents, step };
}

test('every deception-abyss stage renders in both OS skins without throwing', () => {
  const scene = scenes.get('deception-abyss', null);
  for (const os of ['win', 'mac']) {
    for (const step of scene.steps.filter(item => item.app !== 'toast')) {
      const { node } = renderStep(step.id, { os });
      assert.ok(node, `${os} ${step.id} rendered`);
      assert.equal(node.dataset.app, step.app === 'browser' ? 'browser' : 'mail');
      assert.equal(walk(node).some(item => ['INPUT', 'TEXTAREA', 'SELECT'].includes(item.tagName) || item.attrs.contenteditable !== undefined), false, `${step.id} has no editable control`);
    }
  }
});

test('mailbox stage shows the silent reads and the new auto-forward rule, and offers only Continue or a safe exit', () => {
  const { node, intents, step } = renderStep('mailbox');
  const all = texts(node);
  for (const [, subject] of step.mailbox.threads) assert.ok(all.includes(subject), subject);
  assert.ok(all.includes(step.mailbox.newRule[0]) && all.includes('Auto-forward invoices'));
  assert.ok(all.includes('Added by Invoice Helper'));
  const rule = walk(node).find(item => hasClass(item, 'oa-rule-new'));
  assert.ok(rule && hasClass(rule, 'oa-reveal'), 'the rule entry is revealed by CSS animation, never a timer');
  assert.deepEqual(buttons(node).map(item => item.textContent), ['Delete', 'Report phishing', 'Continue']);
  buttonLabelled(node, 'Continue').click();
  buttonLabelled(node, 'Report phishing').click();
  buttonLabelled(node, 'Delete').click();
  assert.deepEqual(intents.map(intent => intent.choiceId), ['continue', 'report', 'delete']);
  assert.equal(node.children.length, 1);

  const pending = renderStep('mailbox', { patch: state => { state.scene.pendingActionId = 'continue'; } });
  assert.equal(buttonLabelled(pending.node, 'Continuing…').disabled, true);
  assert.equal(walk(pending.node).find(item => hasClass(item, 'oa-mailbody')).dataset.still, '1', 'a pending click stops the reveal from replaying');
});

test('redirect stage shows the fake reply with fictional bank details in the invoice thread', () => {
  const { node, intents, step } = renderStep('redirect');
  const all = texts(node);
  assert.ok(all.includes(step.redirect.thread));
  assert.ok(all.some(text => /new bank details/.test(text)));
  for (const [label, value] of step.redirect.reply.bank) assert.ok(all.includes(label) && all.includes(value), label);
  assert.ok(all.includes(step.redirect.reply.note));
  assert.ok(all.includes(`<${step.redirect.reply.from[1]}>`));
  buttonLabelled(node, step.redirect.button).click();
  buttonLabelled(node, 'Report phishing').click();
  assert.deepEqual(intents.map(intent => intent.choiceId), ['open-ledger', 'report']);
});

test('payment stage offers Release payment against Verify, second-approver and Report, all as fixed choices', () => {
  const { node, intents } = renderStep('payment');
  assert.equal(node.dataset.app, 'browser');
  assert.ok(texts(node).includes('Changed today'));
  const safeLabels = buttons(node).filter(item => item.dataset.safe === '1').map(item => item.textContent);
  for (const label of ['Verify with a known number', 'Ask the second approver to verify', 'Report']) assert.ok(safeLabels.includes(label), label);
  const release = buttonLabelled(node, 'Release payment');
  assert.equal(release.dataset.primary, '1');
  release.click();
  buttonLabelled(node, 'Verify with a known number').click();
  buttonLabelled(node, 'Ask the second approver to verify').click();
  buttonLabelled(node, 'Report').click();
  assert.deepEqual(intents.map(intent => intent.choiceId), ['release', 'call-known', 'second-approver', 'report']);
  for (const intent of intents) assert.ok(model.parseIntent(intent), JSON.stringify(intent));
  const releasing = renderStep('payment', { patch: state => { state.scene.pendingActionId = 'release'; } });
  assert.equal(buttonLabelled(releasing.node, 'Releasing payment…').disabled, true);
});

test('consent stage asks a fictional app for mail and payments and keeps Allow and Deny', () => {
  const { node, intents } = renderStep('consent');
  const all = texts(node);
  assert.ok(all.includes('Read your mail and attachments') && all.includes('Manage payments on your behalf'));
  buttonLabelled(node, 'Allow').click();
  buttonLabelled(node, 'Deny').click();
  assert.deepEqual(intents.map(intent => intent.choiceId), ['allow', 'deny']);
});

function renderDebrief(path, stepId) {
  const scene = scenes.get('deception-abyss', { name: 'Business email compromise', year: 2013 });
  const intents = [];
  const run = model.createState(profile, plain(scene), { runId: `apps-debrief-${path}-${stepId}`.slice(0, 32) });
  const state = plain(run);
  state.auth = 'desktop';
  state.scene = { ...state.scene, phase: 'debrief', stepId, path };
  const node = apps.render({ window: { ...winRec('debrief', 'debrief'), contentStepId: 'debrief' }, state, scene, profile, creatureSrc: null, os: 'win', reducedMotion: false, proofAvailable: true, intent: intent => intents.push(plain(intent)), notification: () => null });
  return { node, intents };
}

test('the fell debrief lists every stage, the safe steps, the BEC and OAuth-worm notes and a labelled containment line', () => {
  const { node } = renderDebrief('fell', 'payment');
  const items = walk(node).filter(item => item.tagName === 'LI' && /^(passed|stopped|skipped)$/.test(item.className));
  assert.deepEqual(items.map(item => item.className), ['passed', 'passed', 'passed', 'passed', 'passed', 'passed']);
  assert.deepEqual(items.map(item => item.children[0].textContent), ['1. Lure', '2. Consent', '3. Mailbox access', '4. Redirect', '5. Payment', '6. Attack']);
  assert.equal(items[5].children[1].textContent, 'Ran');
  assert.ok(texts(node).includes('Safe step: Verify with a known number, ask a second approver, or report.'));
  const all = texts(node).join('\n');
  assert.match(all, /Inspired by Business email compromise \(2013\)/);
  assert.match(all, /Attack modelled: Business email compromise \(BEC\)/);
  assert.match(all, /2017 Google Docs OAuth worm/);
  const containment = walk(node).find(item => hasClass(item, 'oa-containment'));
  assert.equal(containment.children[0].textContent, 'Containment. ');
  assert.match(containment.children[1].textContent, /In the Vultr-backed version the sandbox revokes the token and is torn down here/);
  assert.match(containment.children[1].textContent, /no Vultr sandbox ran/);
});

test('the safe debrief marks the stage where the user stopped and skips the later ones', () => {
  for (const [stepId, stopped] of [['toast', 0], ['consent', 1], ['mailbox', 2], ['redirect', 3], ['payment', 4]]) {
    const { node } = renderDebrief('safe', stepId);
    const items = walk(node).filter(item => item.tagName === 'LI' && /^(passed|stopped|skipped)$/.test(item.className));
    assert.equal(items.length, 6);
    items.forEach((item, index) => assert.equal(item.className, index < stopped ? 'passed' : index === stopped ? 'stopped' : 'skipped', `${stepId} stage ${index + 1}`));
    assert.equal(items[stopped].children[1].textContent, 'You stopped it here');
    assert.equal(walk(node).some(item => hasClass(item, 'oa-containment')), true);
  }
});

test('other profiles keep their original steps and debrief without a stage list', () => {
  const scene = scenes.get('intrusion-abyss', null);
  for (const step of scene.steps.filter(item => item.app !== 'toast')) assert.ok(renderStep(step.id, { scene, profileId: 'intrusion-abyss' }).node, step.id);
  const intents = [];
  const run = plain(model.createState(profile, plain(scene), { runId: 'apps-other-debrief' }));
  run.auth = 'desktop';
  run.scene = { ...run.scene, phase: 'debrief', stepId: 'consent', path: 'fell' };
  const node = apps.render({ window: winRec('debrief', 'debrief'), state: run, scene, profile: { ...profile, id: 'intrusion-abyss' }, creatureSrc: null, os: 'win', reducedMotion: false, intent: intent => intents.push(intent), notification: () => null });
  assert.equal(walk(node).some(item => hasClass(item, 'oa-stages') || hasClass(item, 'oa-containment')), false);
});
