import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SKINS = ['win', 'mac'];
const FILES = { win: 'ocean-skin-win.js', mac: 'ocean-skin-mac.js' };
const sourceOf = id => readFileSync(new URL(`../desktop-comparison/previews/${FILES[id]}`, import.meta.url), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

// Hand-rolled DOM: just enough tree, events (with bubbling), attributes and style for the skins.
function createDom({ width = 1280, height = 720 } = {}) {
  const byId = new Map();
  const windowListeners = {};
  const doc = { activeElement: null };
  const split = value => String(value).split(/\s+/).filter(Boolean);
  function makeNode(tag) {
    const node = {
      tagName: tag.toUpperCase(), children: [], parentNode: null, attrs: {}, dataset: {}, style: { cssText: '' }, listeners: {},
      className: '', textContent: '', innerHTML: '', hidden: false, type: '', title: '', id: '', clientWidth: width, clientHeight: height,
      get firstChild() { return node.children[0] || null; },
      get lastChild() { return node.children[node.children.length - 1] || null; },
      get isConnected() { let n = node; while (n.parentNode) n = n.parentNode; return n === doc.body; },
      classList: {
        add: (...names) => { node.className = [...new Set([...split(node.className), ...names])].join(' '); },
        remove: (...names) => { node.className = split(node.className).filter(n => !names.includes(n)).join(' '); },
        contains: name => split(node.className).includes(name),
      },
      setAttribute(name, value) { node.attrs[name] = String(value); if (name === 'id') { node.id = String(value); byId.set(String(value), node); } },
      getAttribute(name) { return name in node.attrs ? node.attrs[name] : null; },
      removeAttribute(name) { delete node.attrs[name]; },
      append(...items) { for (const item of items) node.appendChild(item); },
      appendChild(child) { if (child.parentNode) child.parentNode.removeChild(child); child.parentNode = node; node.children.push(child); return child; },
      removeChild(child) { node.children.splice(node.children.indexOf(child), 1); child.parentNode = null; return child; },
      replaceChildren(...items) { for (const child of node.children) child.parentNode = null; node.children = []; node.append(...items); },
      contains(other) { for (let n = other; n; n = n.parentNode) if (n === node) return true; return false; },
      closest(selector) {
        const tags = selector.split(',').map(s => s.trim().toUpperCase());
        for (let n = node; n; n = n.parentNode) if (tags.includes(n.tagName)) return n;
        return null;
      },
      addEventListener(type, fn) { (node.listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { node.listeners[type] = (node.listeners[type] || []).filter(f => f !== fn); },
      focus() { doc.activeElement = node; },
      dispatch(type, props = {}) {
        let stopped = false;
        const event = { type, target: node, defaultPrevented: false, preventDefault() { event.defaultPrevented = true; }, stopPropagation() { stopped = true; }, ...props };
        for (let n = node; n && !stopped; n = n.parentNode) for (const fn of [...(n.listeners[type] || [])]) fn(event);
        return event;
      },
    };
    return node;
  }
  doc.createElement = makeNode;
  doc.getElementById = id => byId.get(id) || null;
  doc.body = makeNode('body');
  doc.head = makeNode('head');
  const win = {
    innerWidth: width, innerHeight: height, console,
    addEventListener(type, fn) { (windowListeners[type] ||= []).push(fn); },
    setInterval: () => 1, setTimeout: () => 1,
  };
  win.window = win;
  win.document = doc;
  return { win, doc };
}

const walk = (node, out = []) => { out.push(node); for (const child of node.children) walk(child, out); return out; };
const hasClass = (node, name) => node.className.split(/\s+/).includes(name);
const findAll = (node, pred) => walk(node).filter(pred);
const byClass = (node, name) => findAll(node, n => hasClass(n, name));
const byLabel = (node, label) => findAll(node, n => n.attrs['aria-label'] === label)[0];
const byText = (node, text) => findAll(node, n => n.tagName === 'BUTTON' && n.textContent === text)[0];

function loadSkin(id, options = {}) {
  const { win, doc } = createDom(options);
  const context = vm.createContext(win);
  vm.runInContext(sourceOf(id), context, { filename: FILES[id] });
  const intents = [];
  const root = doc.createElement('div');
  doc.body.append(root);
  const skin = win.OceanSkins[id];
  skin.mount(root, {
    intent: intent => intents.push(plain(intent)),
    profile: { depthId: 'abyss' },
    reducedMotion: !!options.reducedMotion,
    notification: n => ({ app: 'Mail', title: `Title ${n.id}`, body: 'Body text', icon: 'mail' }),
  });
  return { skin, root, doc, win, intents };
}

const bounds = (x, y, w, h) => ({ x, y, w, h });
const winRec = (id, app, b, mode = 'normal') => ({ id, app, contentStepId: 'mail', mode, bounds: b, folderId: null, selectedEntryId: null, tabId: null });
function makeState(overrides = {}) {
  return {
    v: 2, runId: 'run00001', revision: 3, auth: 'desktop', scene: { phase: 'lure' },
    windows: [winRec('a1', 'files', bounds(40, 40, 400, 300)), winRec('b2', 'browser', bounds(300, 120, 500, 380))],
    order: ['a1', 'b2'], focusedWindowId: 'b2', notifications: [], centreOpen: false, ...overrides,
  };
}

function mountChrome(id, win, state, options) {
  const env = loadSkin(id, options);
  const node = env.doc.createElement('div');
  node.dataset.title = 'Doc title';
  const el = env.skin.windowChrome(win, node, state);
  env.skin.windowLayer.append(el);
  return { ...env, el };
}

for (const id of SKINS) {
  test(`${id} skin: API shape and mount layers`, () => {
    const { skin, root } = loadSkin(id);
    for (const name of ['mount', 'renderLock', 'renderShell', 'windowChrome', 'toLogical', 'fromLogical', 'work']) assert.equal(typeof skin[name], 'function', name);
    assert.ok(skin.windowLayer, 'windowLayer exists after mount');
    assert.ok(root.classList.contains(`os-skin-${id}`));
    assert.equal(root.dataset.skin, id);
    assert.equal(root.dataset.depth, 'abyss');
  });

  test(`${id} skin: logical <-> px mapping round-trips and stays inside the work area`, () => {
    for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 900, height: 640 }]) {
      const { skin } = loadSkin(id, size);
      const area = skin.work();
      assert.ok(area.w === size.width && area.h < size.height && area.h > 0, 'work area excludes the bars');
      for (const b of [bounds(0, 0, 1000, 600), bounds(100, 50, 400, 300), bounds(37, 211, 333, 177), bounds(999, 599, 1, 1)]) {
        const px = skin.fromLogical(b);
        assert.ok(px.x >= area.x && px.y >= area.y, 'origin inside work area');
        assert.deepEqual(plain(skin.toLogical(px)), b);
      }
      const clamped = skin.toLogical({ x: area.x + area.w + 500, y: area.y - 300, w: area.w * 3, h: 40 });
      assert.ok(clamped.x >= 0 && clamped.x + clamped.w <= 1000 && clamped.y >= 0 && clamped.w <= 1000);
    }
  });

  test(`${id} skin: locked screen has hint and emits only show-sign-in`, () => {
    const { skin, root, intents } = loadSkin(id);
    skin.renderLock(makeState({ auth: 'locked' }));
    const lock = byClass(root, 'os-lock')[0];
    assert.equal(lock.hidden, false);
    assert.ok(findAll(lock, n => n.textContent === 'Click or press Enter to sign in').length >= 1);
    lock.dispatch('click');
    lock.dispatch('keydown', { key: 'Enter' });
    lock.dispatch('keydown', { key: 'a' });
    assert.deepEqual(intents, [{ kind: 'show-sign-in' }, { kind: 'show-sign-in' }]);
  });

  test(`${id} skin: sign-in shows fixed account, masked dots, a real button; only button or Enter commits`, () => {
    const { skin, root, intents } = loadSkin(id);
    skin.renderLock(makeState({ auth: 'sign-in' }));
    const lock = byClass(root, 'os-lock')[0];
    assert.ok(findAll(lock, n => n.textContent === 'Training User').length >= 1);
    const dots = findAll(lock, n => n.attrs.role === 'img')[0];
    assert.ok(dots && dots.children.length >= 8, 'masked dots');
    assert.equal(findAll(lock, n => ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName)).length, 0);
    const go = byLabel(lock, 'Sign in');
    assert.equal(go.tagName, 'BUTTON');
    assert.equal(go.type, 'button');
    lock.dispatch('click');
    lock.dispatch('keydown', { key: 'x' });
    assert.deepEqual(intents, [], 'clicks and stray keys do not sign in');
    go.dispatch('click');
    assert.deepEqual(intents, [{ kind: 'sign-in' }]);
    lock.dispatch('keydown', { key: 'Enter' });
    assert.deepEqual(intents.at(-1), { kind: 'sign-in' });
    // Enter on the focused button itself is handled by its click, not duplicated by the layer
    const before = intents.length;
    lock.dispatch('keydown', { key: 'Enter', target: go });
    assert.equal(intents.length, before);
    skin.renderLock(makeState({ auth: 'desktop' }));
    assert.equal(lock.hidden, true);
  });

  test(`${id} skin: shell buttons emit exact window/app intents`, () => {
    const { skin, root, intents } = loadSkin(id);
    const state = makeState({ windows: [winRec('a1', 'files', bounds(40, 40, 400, 300), 'minimized'), winRec('b2', 'browser', bounds(300, 120, 500, 380))] });
    skin.renderShell(state);
    const launcher = byLabel(root, id === 'win' ? 'Mail, pinned' : 'Mail, pinned');
    launcher.dispatch('click');
    const minimised = byLabel(root, id === 'win' ? 'File Explorer, minimised' : 'Finder');
    minimised.dispatch('click');
    const front = byLabel(root, id === 'win' ? 'Microsoft Edge' : 'Safari');
    front.dispatch('click');
    assert.deepEqual(intents[0], { kind: 'open-app', app: 'mail' });
    assert.deepEqual(intents[1], { kind: 'restore', id: 'a1' });
    assert.deepEqual(intents[2], id === 'win' ? { kind: 'minimize', id: 'b2' } : { kind: 'focus-window', id: 'b2' });
    const clock = byLabel(root, 'Notification centre') || byLabel(root, 'Notification Centre');
    clock.dispatch('click');
    assert.deepEqual(intents.at(-1), { kind: 'toggle-centre' });
  });

  test(`${id} skin: running and minimised indicators are present`, () => {
    const { skin, root } = loadSkin(id);
    skin.renderShell(makeState({ windows: [winRec('a1', 'files', bounds(40, 40, 400, 300), 'minimized'), winRec('b2', 'browser', bounds(300, 120, 500, 380))] }));
    if (id === 'win') {
      assert.ok(byClass(root, 'is-active').length === 1, 'active underline');
      assert.ok(byClass(root, 'is-min').length === 1, 'minimised indicator');
      assert.ok(byClass(root, 'is-running').length === 2);
    } else {
      assert.ok(byClass(root, 'is-running').length === 2, 'dock running dots');
      assert.ok(byLabel(root, 'Restore Finder window'), 'minimised window lives in the dock');
      assert.ok(findAll(root, n => n.tagName === "B" && n.textContent === "Safari").length === 1, "frontmost app labelling");
    }
  });

  test(`${id} skin: toast and centre emit notification.open / dismiss-notification, with aria-live`, () => {
    const { skin, root, intents } = loadSkin(id);
    const state = makeState({ notifications: [{ id: 'n1', appId: 'mail', stepId: 'toast' }] });
    skin.renderShell(state);
    const host = byClass(root, 'os-toast-host')[0];
    assert.equal(host.attrs['aria-live'], 'polite');
    assert.equal(host.attrs.role, 'status');
    const toast = byClass(host, 'os-toast')[0];
    assert.ok(findAll(toast, n => n.textContent === 'Title n1').length === 1, 'text comes from ctx.notification');
    byText(toast, 'Open').dispatch('click');
    byLabel(toast, 'Dismiss notification from Mail').dispatch('click');
    toast.dispatch('click');
    assert.deepEqual(intents, [
      { kind: 'choose', choiceId: 'notification.open' },
      { kind: 'dismiss-notification', id: 'n1' },
      { kind: 'choose', choiceId: 'notification.open' },
    ]);
    skin.renderShell({ ...state, centreOpen: true });
    assert.equal(byClass(host, 'os-toast').length, 0, 'toast hides while the centre is open');
    const panel = byClass(root, 'os-centre')[0];
    assert.ok(panel && byClass(panel, 'os-toast').length === 1);
    assert.equal(panel.attrs.role, 'dialog');
    skin.renderShell({ ...state, notifications: [], centreOpen: true });
    assert.ok(findAll(byClass(root, 'os-centre')[0], n => n.textContent === 'No new notifications').length === 1);
  });

  test(`${id} skin: window chrome buttons emit exact intents`, () => {
    const state = makeState();
    const rec = state.windows[1];
    const env = mountChrome(id, rec, state);
    const label = (win, mac) => (id === 'win' ? win : mac);
    byLabel(env.el, 'Minimise').dispatch('click');
    byLabel(env.el, label('Maximise', 'Full size')).dispatch('click');
    byLabel(env.el, 'Close').dispatch('click');
    assert.deepEqual(env.intents, [{ kind: 'minimize', id: 'b2' }, { kind: 'expand', id: 'b2' }, { kind: 'close', id: 'b2' }]);
    assert.equal(env.el.attrs['aria-label'], 'Doc title');
    assert.ok(hasClass(env.el, 'is-focused'));
    const expandedRec = { ...rec, mode: 'expanded' };
    const env2 = mountChrome(id, expandedRec, state);
    byLabel(env2.el, label('Restore down', 'Exit full size')).dispatch('click');
    assert.deepEqual(env2.intents, [{ kind: 'restore', id: 'b2' }]);
    assert.equal(byClass(env2.el, 'os-rz').length, 0, 'no resize handles while expanded');
    const area = env2.skin.work();
    assert.equal(env2.el.style.width, `${Math.round(area.w)}px`);
    const env3 = mountChrome(id, { ...rec, mode: 'minimized' }, state);
    assert.equal(env3.el.hidden, true);
  });

  test(`${id} skin: dragging the titlebar emits focus-window then move-window with logical bounds`, () => {
    const state = makeState({ focusedWindowId: 'b2' });
    const rec = state.windows[0]; // a1 is unfocused
    const env = mountChrome(id, rec, state);
    const bar = byClass(env.el, 'os-titlebar')[0];
    const area = env.skin.work();
    bar.dispatch('pointerdown', { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    bar.dispatch('pointermove', { clientX: 100 + area.w / 10, clientY: 100 + area.h / 10 });
    bar.dispatch('pointerup', { clientX: 100 + area.w / 10, clientY: 100 + area.h / 10, pointerId: 1 });
    assert.deepEqual(env.intents, [{ kind: 'focus-window', id: 'a1' }, { kind: 'move-window', id: 'a1', bounds: bounds(140, 100, 400, 300) }]);
    // far past the edge: clamped into the work area
    const env2 = mountChrome(id, rec, makeState({ focusedWindowId: 'a1' }));
    const bar2 = byClass(env2.el, 'os-titlebar')[0];
    bar2.dispatch('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    bar2.dispatch('pointermove', { clientX: 99999, clientY: 99999 });
    bar2.dispatch('pointerup', { clientX: 99999, clientY: 99999, pointerId: 1 });
    assert.deepEqual(env2.intents, [{ kind: 'move-window', id: 'a1', bounds: bounds(600, 300, 400, 300) }]);
    // a click without movement only focuses; right button does nothing
    const env3 = mountChrome(id, rec, state);
    const bar3 = byClass(env3.el, 'os-titlebar')[0];
    bar3.dispatch('pointerdown', { button: 2, clientX: 10, clientY: 10, pointerId: 1 });
    bar3.dispatch('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    bar3.dispatch('pointerup', { clientX: 10, clientY: 10, pointerId: 1 });
    assert.deepEqual(env3.intents, [{ kind: 'focus-window', id: 'a1' }]);
  });

  test(`${id} skin: edge handles emit resize-window with logical bounds and respect the minimum size`, () => {
    const state = makeState({ focusedWindowId: 'b2' });
    const rec = state.windows[1];
    const env = mountChrome(id, rec, state);
    const handles = byClass(env.el, 'os-rz');
    assert.deepEqual(handles.map(h => h.dataset.edge).sort(), ['e', 'n', 'ne', 'nw', 's', 'se', 'sw', 'w']);
    const area = env.skin.work();
    const se = handles.find(h => h.dataset.edge === 'se');
    se.dispatch('pointerdown', { button: 0, clientX: 500, clientY: 500, pointerId: 2 });
    se.dispatch('pointermove', { clientX: 500 + area.w / 20, clientY: 500 + area.h / 10 });
    se.dispatch('pointerup', { clientX: 500, clientY: 500, pointerId: 2 });
    assert.deepEqual(env.intents, [{ kind: 'resize-window', id: 'b2', bounds: bounds(300, 120, 550, 440) }]);
    const env2 = mountChrome(id, rec, state);
    const nw = byClass(env2.el, 'os-rz').find(h => h.dataset.edge === 'nw');
    nw.dispatch('pointerdown', { button: 0, clientX: 400, clientY: 400, pointerId: 2 });
    nw.dispatch('pointermove', { clientX: 99999, clientY: 99999 });
    nw.dispatch('pointerup', { clientX: 99999, clientY: 99999, pointerId: 2 });
    const [intent] = env2.intents;
    assert.equal(intent.kind, 'resize-window');
    const px = env2.skin.fromLogical(intent.bounds);
    assert.ok(px.w >= 319 && px.h >= 199, 'minimum size kept');
    assert.equal(intent.bounds.x + intent.bounds.w, 800, 'opposite edge stays put');
  });

  test(`${id} skin: keyboard moves and resizes from the titlebar`, () => {
    const state = makeState();
    const env = mountChrome(id, state.windows[1], state);
    const bar = byClass(env.el, 'os-titlebar')[0];
    assert.equal(bar.attrs.tabindex, '0');
    bar.dispatch('keydown', { key: 'ArrowRight' });
    bar.dispatch('keydown', { key: 'ArrowDown', shiftKey: true });
    bar.dispatch('keydown', { key: 'q' });
    assert.deepEqual(env.intents, [
      { kind: 'move-window', id: 'b2', bounds: bounds(320, 120, 500, 380) },
      { kind: 'resize-window', id: 'b2', bounds: bounds(320, 120, 500, 400) },
    ]);
  });

  test(`${id} skin: clicking inside an unfocused window focuses it, but not clicks on buttons`, () => {
    const state = makeState();
    const env = mountChrome(id, state.windows[0], state);
    const inner = env.doc.createElement('button');
    env.el.append(inner);
    inner.dispatch('click');
    env.el.dispatch('click');
    assert.deepEqual(env.intents, [{ kind: 'focus-window', id: 'a1' }]);
  });

  test(`${id} skin: reduced motion class, no editable controls, no leftover ocean chrome`, () => {
    const env = loadSkin(id, { reducedMotion: true });
    assert.ok(env.root.classList.contains('os-rm'));
    for (const auth of ['locked', 'sign-in', 'desktop']) {
      const state = makeState({ auth, notifications: [{ id: 'n1', appId: 'mail', stepId: 'toast' }], centreOpen: auth === 'desktop' });
      env.skin.renderLock(state);
      env.skin.renderShell(state);
      if (auth === 'desktop') for (const rec of state.windows) env.skin.windowLayer.append(env.skin.windowChrome(rec, env.doc.createElement('div'), state));
    }
    const nodes = walk(env.root);
    assert.equal(nodes.filter(n => ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName) || 'contenteditable' in n.attrs).length, 0);
    assert.equal(nodes.filter(n => /training/i.test(n.className) && /chip|pill/i.test(n.className)).length, 0, 'no per-window Training pill');
    assert.equal(nodes.filter(n => /ocean-chip/.test(n.className)).length, 0);
  });

  test(`${id} skin: source has no network, eval, storage or text-collection APIs`, () => {
    const source = sourceOf(id);
    const forbidden = [
      /https?:\/\//i, /\bwss?:\/\//i, /\/\/[a-z0-9-]+\.[a-z]{2,}\//i, /\beval\s*\(/, /new\s+Function\b/, /\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/, /importScripts/, /\bimport\s*\(/,
      /\blocalStorage\b/, /\bsessionStorage\b/, /\bindexedDB\b/, /document\.cookie/, /postMessage/, /<input\b/i, /<textarea\b/i, /contenteditable/i,
      /createElement\(\s*['"](?:input|textarea|select)['"]/, /\burl\(\s*['"]?(?!#|data:)/i, /@import/, /\bsrc\s*=/, /<img\b/i, /\.value\b/,
      /addEventListener\(\s*['"](?:keypress|keyup|input|change|paste)['"]/,
    ];
    for (const pattern of forbidden) assert.ok(!pattern.test(source), `${id}: ${pattern}`);
  });

  test(`${id} skin: depth tint lives on root[data-depth]; no ocean outlines`, () => {
    const source = sourceOf(id);
    const { doc } = loadSkin(id);
    const css = doc.head.children.map(n => n.textContent).join("");
    for (const depth of ['sunlight', 'twilight', 'midnight', 'abyss', 'trench']) assert.ok(css.includes(`[data-depth="${depth}"]`), depth);
    assert.ok(!/--ocean-accent/.test(source));
    assert.ok(!/ocean-chip/.test(source));
    assert.ok(/:focus-visible\{outline:2px solid var\(--os-depth\)/.test(source), 'focus ring uses the depth accent');
    assert.ok(/prefers-reduced-motion:reduce/.test(source));
    assert.ok(/prefers-color-scheme:dark/.test(source));
  });
}

test('the two skins coexist on one window object without sharing state', () => {
  const { win } = createDom();
  const context = vm.createContext(win);
  for (const id of SKINS) vm.runInContext(sourceOf(id), context);
  assert.deepEqual(Object.keys(win.OceanSkins).sort(), ['mac', 'win']);
  assert.notEqual(win.OceanSkins.win.work().h, win.OceanSkins.mac.work().h, 'different bars reserve different space');
});

test('hook vocabulary documented in SKIN-HOOKS.md exists in both skins', () => {
  const hooks = ['os-toolbar', 'os-sidebar', 'os-address', 'os-btn', 'os-btn-primary', 'os-card', 'os-warning', 'os-split', 'os-row', 'os-tab', 'os-field'];
  const doc = readFileSync(new URL('../.planning/ocean-scenes/SKIN-HOOKS.md', import.meta.url), 'utf8');
  for (const id of SKINS) {
    const source = sourceOf(id);
    for (const hook of hooks) {
      assert.ok(source.includes(`.${hook}`), `${id} styles .${hook}`);
      assert.ok(doc.includes(`.${hook}`), `docs mention .${hook}`);
    }
  }
});
