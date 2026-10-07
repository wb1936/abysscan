// Protocol v2 renderer (see .planning/ocean-scenes/CONTRACT-V2.md). The parent page owns one DesktopState; this frame only
// renders it with a skin (OceanSkins.win / .mac) and OceanApps content, and turns gestures into bounded intents.
// No scene progression, no scene timers, no programmatic unlocking: the template is a passive wallpaper backdrop.
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('oceanShell') !== '1' || window.parent === window) return;

  const VERSION = 2;
  const SKIN_KEY = location.pathname.includes('/windows11/') ? 'win' : 'mac';
  const SHELL = SKIN_KEY === 'win' ? 'windows' : 'macos';
  const FAMILIES = new Set(['deception', 'intrusion', 'network-abuse', 'trusted-source', 'theft-surveillance', 'extortion-destruction']);
  const DEPTHS = new Set(['sunlight', 'twilight', 'midnight', 'abyss', 'trench']);
  const AUTHS = new Set(['locked', 'sign-in', 'desktop']);
  const PHASES = new Set(['boot', 'lure', 'action', 'attack', 'debrief', 'safe', 'done']);
  const REPLAY_MODES = new Set(['normal', 'guided-safe', 'patched']);
  const APPS = new Set(['mail', 'browser', 'files', 'mfa', 'updates', 'debrief', 'notification-centre']);
  const MODES = new Set(['normal', 'minimized', 'expanded']);
  const ID = /^[a-z0-9-]{1,24}$/;
  const STEP_ID = /^[a-z0-9-]{1,40}$/;
  const RUN_ID = /^[a-z0-9-]{8,32}$/;
  const MAX_STATE_BYTES = 4096;
  const MAX_WINDOWS = 8;
  const MAX_NOTIFICATIONS = 4;
  const MAX_CREATURE_SRC = 2500000;
  const COUNTER_MAX = 2 ** 31;
  // Work-area reservation (px) for the plain skin's bar; real skins own their work area through skin.work().
  const INSETS = SKIN_KEY === 'win' ? { top: 0, bottom: 48 } : { top: 25, bottom: 76 };

  const $ = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const hasKeys = (value, required, optional = []) => record(value) && required.every(key => Object.hasOwn(value, key)) &&
    Object.keys(value).every(key => required.includes(key) || optional.includes(key));
  const counter = value => Number.isInteger(value) && value >= 0 && value <= COUNTER_MAX;
  const text = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;
  const nullable = (value, test) => value === null || test(value);
  const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  // ---- passive backdrop: the template shows only its wallpaper ----
  const root = $('div', 'ocean-shell-bridge');
  root.dataset.shell = SHELL;
  root.tabIndex = -1;
  const coachNode = $('div', 'ob-coach');
  coachNode.setAttribute('role', 'status');
  coachNode.hidden = true;
  const captionNode = $('div', 'ob-caption');
  captionNode.setAttribute('role', 'status');
  captionNode.hidden = true;

  const css = document.createElement('style');
  css.textContent = `
    html,body{background:#031c2b}
    ${SKIN_KEY === 'win'
      ? '.App>.bootscreen,.App>.lockscreen,.appwrap>:not(.background),.aboutApp,.getstarted{display:none!important}'
      : '#stage>:not(#wall),#boot,#lock{display:none!important}'}
    .ocean-shell-bridge{position:fixed;inset:0;z-index:2147480000;overflow:hidden;color:#eaf3f4;font:13px/1.45 system-ui,-apple-system,BlinkMacSystemFont,sans-serif;outline:none;--ocean-accent:#9debdc}
    .ocean-shell-bridge[data-depth="sunlight"]{--ocean-accent:#7de4d1}
    .ocean-shell-bridge[data-depth="twilight"]{--ocean-accent:#72c9e8}
    .ocean-shell-bridge[data-depth="midnight"]{--ocean-accent:#9baeff}
    .ocean-shell-bridge[data-depth="abyss"]{--ocean-accent:#d1a7ff}
    .ocean-shell-bridge[data-depth="trench"]{--ocean-accent:#dd9bcf}
    .ocean-shell-bridge.rm *,.ocean-shell-bridge.rm{animation:none!important;transition:none!important}
    .ocean-shell-bridge [data-ob-window]{transition:filter 1.2s ease}
    .ocean-shell-bridge.ocean-hit [data-ob-window]{filter:saturate(.45) brightness(.82)}
    .ob-coach{position:absolute;left:50%;bottom:var(--ob-bottom,60px);transform:translateX(-50%);z-index:95;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:center;max-width:min(620px,calc(100vw - 24px));padding:8px 16px;border:1px solid var(--ocean-accent);border-radius:14px;background:#06222ae6;color:#eaf4f5;font-size:12.5px;text-align:center;pointer-events:none;backdrop-filter:blur(12px);animation:ob-fade .35s ease}
    .ob-coach button{pointer-events:auto}
    .ob-coach[hidden],.ob-caption[hidden]{display:none}
    .ob-coach b{color:var(--ocean-accent)}
    .ob-btn{padding:4px 12px;border:1px solid #ffffff55;border-radius:6px;background:#ffffff1a;color:#fff;font:600 12.5px system-ui,sans-serif;cursor:pointer}
    .ob-btn.primary{background:var(--ocean-accent);color:#06222a}
    .ob-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
    .ob-caption{position:absolute;left:50%;top:48px;transform:translateX(-50%);z-index:210;max-width:min(640px,calc(100vw - 24px));padding:9px 18px;border:1px solid var(--ocean-accent);border-radius:12px;background:#10051ee6;color:#fbeaff;font-size:13px;text-align:center;pointer-events:none;animation:ob-fade .4s ease}
    @keyframes ob-fade{from{opacity:0}to{opacity:1}}

    .ob-plain-windows{position:absolute;inset:0}
    .ob-win{position:absolute;display:flex;flex-direction:column;overflow:hidden;background:#fff;color:#1b1b1b;border-radius:8px;box-shadow:0 0 0 1px #0003,0 10px 30px #0006}
    .ob-win[hidden]{display:none}
    .ob-titlebar{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:0 6px 0 10px;height:32px;background:#f3f3f3;cursor:default;user-select:none;touch-action:none}
    .ob-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
    .ob-cap{width:34px;height:26px;border:0;border-radius:4px;background:transparent;color:inherit;font:13px system-ui,sans-serif;cursor:pointer}
    .ob-cap:hover{background:#0000001a}
    .ob-body{flex:1;min-height:0;position:relative;overflow:auto}
    .ob-grip{position:absolute;right:0;bottom:0;width:14px;height:14px;cursor:nwse-resize;touch-action:none}
    .ob-bar{position:absolute;left:0;right:0;bottom:0;height:${INSETS.bottom || 44}px;z-index:100;display:flex;align-items:center;gap:6px;padding:0 10px;background:#101820d9;backdrop-filter:blur(20px)}
    .ob-bar[hidden]{display:none}
    .ob-toasts{position:absolute;right:12px;bottom:${(INSETS.bottom || 44) + 12}px;z-index:120;display:flex;flex-direction:column;gap:8px;width:min(340px,calc(100vw - 24px))}
    .ob-toast{padding:10px 12px;border-radius:8px;background:#f6f6f8;color:#1b1b1b;box-shadow:0 8px 28px #0008}
    .ob-toast p{margin:2px 0 8px;color:#454545}
    .ob-toast .row{display:flex;gap:8px}
    .ob-toast .ob-btn{border-color:#0003;background:#ececee;color:#1b1b1b}
    .ob-toast .ob-btn.primary{background:#005fb8;color:#fff}
    .ob-lock{position:absolute;inset:0;z-index:200;display:grid;place-items:center;background:linear-gradient(#0b2a3dcc,#041622f2);text-align:center}
    .ob-lock[hidden]{display:none}
    .ob-lock h1{margin:0;font:300 64px system-ui,sans-serif}
    .ob-lock p{margin:4px 0 18px;color:#c4dde3}
    .ob-dots{letter-spacing:6px;margin:10px 0 14px;font-size:20px}
  `;
  document.head.append(css);
  document.body.classList.add('ocean-shell-active');
  document.body.append(root);
  for (const child of document.body.children) if (child !== root) child.inert = true;
  if (SHELL === 'macos') disableNativeMac();
  neutraliseNative();
  if (SHELL === 'macos') sanitizeMacDemoIdentity();

  function disableNativeMac() {
    // Startup.run() already scheduled the boot and lock; Finder auto-opens on a timer. All of it stays invisible and inert.
    try {
      clearTimeout(Startup.bootTimer);
      clearInterval(Startup.timer);
      removeEventListener('keydown', Startup.keyGo);
      for (const name of ['lock', 'unlock', 'restart', 'shutDown']) Startup[name] = () => {};
      WM.open = () => null;
    } catch { /* A template without these globals has nothing to neutralise. */ }
    document.getElementById('boot')?.remove();
    document.getElementById('lock')?.remove();
  }
  // Native pointer and global keyboard handling never sees an event aimed outside the bridge layer.
  function neutraliseNative() {
    const types = ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'auxclick', 'contextmenu',
      'wheel', 'touchstart', 'touchmove', 'touchend', 'keydown', 'keyup', 'keypress', 'dragstart'];
    for (const type of types) {
      window.addEventListener(type, event => {
        if (root.contains(event.target)) return;
        event.stopImmediatePropagation();
        if (type === 'contextmenu') event.preventDefault();
      }, true);
    }
    root.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('focus', ensureFocus);
  }
  function ensureFocus() {
    if (!root.inert && !root.contains(document.activeElement)) root.focus({ preventScroll: true });
  }
  function sanitizeMacDemoIdentity() {
    let queued = 0;
    const stage = document.getElementById('stage') ?? document.body;
    new MutationObserver(() => {
      if (queued) return;
      queued = window.setTimeout(() => { queued = 0; sanitizeDemoText(stage); }, 300);
    }).observe(stage, { childList: true, subtree: true });
    sanitizeDemoText(stage);
  }
  function sanitizeDemoText(scope) {
    const replacements = [
      [/Prasenjit/gi, 'Training User'],
      [/Prasen 5G/gi, 'Training Wi-Fi'],
      [/prasenx\.txt/gi, 'training-note.txt'],
      [/Screenshot 2026[‑-]07[‑-]27 at 4\.34\.11 PM\.png/gi, 'training-screenshot.png'],
      [/macbook/gi, 'training-mac'],
      [/Could not load Alpine Lake/gi, 'Weather · training preview'],
    ];
    const sanitize = (value) => replacements.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), value);
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement?.closest('script,style')) node.nodeValue = sanitize(node.nodeValue);
    }
    for (const element of scope.querySelectorAll('*')) {
      for (const attribute of ['alt', 'aria-label', 'placeholder', 'title', 'value']) {
        if (element.hasAttribute(attribute)) element.setAttribute(attribute, sanitize(element.getAttribute(attribute)));
      }
    }
  }

  // ---- run state (configuration + the last DesktopState received; nothing here advances the scene) ----
  const run = { profile: null, scene: null, creatureSrc: null, reduced: false, proofAvailable: true, runId: null, revision: -1, state: null, active: false, suspended: false };
  let port = null;
  let seq = 0;
  const windows = new Map();
  const titles = new Map();
  const addresses = new Map();
  let skin = null;
  let ownLayer = null;
  let coachKey = '';

  // ---- intents out ----
  const BOUNDS_KEYS = ['x', 'y', 'w', 'h'];
  const validBounds = value => hasKeys(value, BOUNDS_KEYS) && BOUNDS_KEYS.every(key => Number.isFinite(value[key]));
  const INTENT_ARGS = {
    'show-sign-in': () => true, 'sign-in': () => true, 'toggle-centre': () => true, 'pick-another': () => true,
    'request-proof': () => run.profile?.id === 'deception-abyss' && run.proofAvailable,
    'open-app': (i) => APPS.has(i.app),
    'focus-window': (i) => ID.test(i.id), minimize: (i) => ID.test(i.id), restore: (i) => ID.test(i.id), expand: (i) => ID.test(i.id), close: (i) => ID.test(i.id),
    'dismiss-notification': (i) => ID.test(i.id),
    'move-window': (i) => ID.test(i.id) && validBounds(i.bounds), 'resize-window': (i) => ID.test(i.id) && validBounds(i.bounds),
    'select-entry': (i) => ID.test(i.id) && ID.test(i.entryId),
    choose: (i) => ID.test(i.choiceId),
    replay: (i) => i.path === 'normal' || i.path === 'safe',
  };
  const INTENT_KEYS = {
    'open-app': ['app'], 'focus-window': ['id'], minimize: ['id'], restore: ['id'], expand: ['id'], close: ['id'], 'dismiss-notification': ['id'],
    'move-window': ['id', 'bounds'], 'resize-window': ['id', 'bounds'], 'select-entry': ['id', 'entryId'], choose: ['choiceId'], replay: ['path'],
  };
  function validIntent(intent) {
    const test = record(intent) && typeof intent.kind === 'string' && Object.hasOwn(INTENT_ARGS, intent.kind) ? INTENT_ARGS[intent.kind] : null;
    return !!test && hasKeys(intent, ['kind', ...(INTENT_KEYS[intent.kind] ?? [])]) && test(intent);
  }
  // Skins open a notification with choose{notification.open} (or open-app for the notification's app); the model calls it choose{open}.
  function translate(intent) {
    if (intent.kind === 'choose' && intent.choiceId === 'notification.open') return { kind: 'choose', choiceId: 'open' };
    if (intent.kind === 'open-app' && run.state?.notifications.some(note => note.appId === intent.app)) return { kind: 'choose', choiceId: 'open' };
    return intent;
  }
  function sendIntent(raw) {
    const intent = record(raw) && validBounds(raw.bounds) ? { ...raw, bounds: Object.fromEntries(BOUNDS_KEYS.map(key => [key, Math.round(raw.bounds[key])])) } : raw;
    const wire = record(intent) ? translate(intent) : intent;
    if (!port || !run.state || !run.active || run.suspended || !validIntent(wire)) return false;
    seq += 1;
    post({ type: 'desktop-intent', runId: run.runId, seq, revision: run.revision, intent: wire });
    return true;
  }
  function post(message, version = VERSION) { port?.postMessage({ version, ...message }); }

  // ---- skins ----
  const workRect = () => {
    const owned = typeof skin?.work === 'function' ? skin.work() : null;
    if (owned && owned.w > 0 && owned.h > 0) return owned;
    const inset = INSETS;
    const width = root.clientWidth || window.innerWidth;
    const height = root.clientHeight || window.innerHeight;
    return { x: 0, y: inset.top, w: width, h: Math.max(1, height - inset.top - inset.bottom) };
  };
  const work = () => workRect();
  for (const key of BOUNDS_KEYS) Object.defineProperty(work, key, { get: () => workRect()[key] });
  const noteContent = note => {
    const step = run.scene?.steps.find(item => item.id === note.stepId);
    return step?.toast ? { app: step.toast.app, title: step.toast.title, body: step.toast.body, icon: note.appId } : null;
  };
  const ctx = {
    os: SKIN_KEY,
    intent: sendIntent,
    work,
    get profile() { return run.profile; },
    get scene() { return run.scene; },
    get state() { return run.state; },
    get creatureSrc() { return run.creatureSrc; },
    get reducedMotion() { return run.reduced; },
    titleFor: win => titles.get(win.id) || null,
    addressFor: win => addresses.get(win.id) || null,
    describe: noteContent,
    notification: noteContent,
  };
  function mountSkin(candidate) {
    candidate.mount(root, ctx);
    skin = candidate;
  }
  function useFallbackSkin() {
    for (const entry of windows.values()) entry.el.remove();
    windows.clear();
    ownLayer?.remove();
    ownLayer = null;
    for (const child of [...root.children]) if (child !== coachNode && child !== captionNode) child.remove();
    skin = null;
    mountSkin(createPlainSkin());
  }
  function callSkin(name, ...args) {
    try { return skin[name](...args); } catch {
      if (skin?.name !== 'plain') { useFallbackSkin(); return callSkin(name, ...args); }
      return null;
    }
  }
  function installSkin() {
    const chosen = window.OceanSkins?.[SKIN_KEY];
    try {
      if (chosen && typeof chosen.mount === 'function') { mountSkin(chosen); return; }
    } catch { /* A broken skin falls back to the plain skin. */ }
    for (const child of [...root.children]) child.remove();
    mountSkin(createPlainSkin());
  }
  function windowHost() {
    const layer = skin?.windowLayer;
    if (layer instanceof Element) return layer;
    if (!ownLayer) {
      ownLayer = $('div', 'ob-plain-windows');
      root.prepend(ownLayer);
    }
    return ownLayer;
  }

  // The plain skin keeps the flow testable and usable when a real skin is missing or throws.
  function createPlainSkin() {
    let layer;
    let bar;
    let toasts;
    let lock;
    let barKey = '';
    let toastKey = '';
    let lockKey = '';
    const button = (label, className, handler) => {
      const node = $('button', className, label);
      node.type = 'button';
      node.addEventListener('click', handler);
      return node;
    };
    const px = bounds => {
      const area = work();
      return { x: area.x + bounds.x / 1000 * area.w, y: area.y + bounds.y / 600 * area.h, w: bounds.w / 1000 * area.w, h: bounds.h / 600 * area.h };
    };
    const logical = rect => {
      const area = work();
      return { x: (rect.x - area.x) / area.w * 1000, y: (rect.y - area.y) / area.h * 600, w: rect.w / area.w * 1000, h: rect.h / area.h * 600 };
    };
    const place = (node, rect) => Object.assign(node.style, { left: `${Math.round(rect.x)}px`, top: `${Math.round(rect.y)}px`, width: `${Math.round(rect.w)}px`, height: `${Math.round(rect.h)}px` });
    function gesture(event, mode, node, win) {
      if (event.button > 0 || event.target.closest('button')) return;
      event.preventDefault();
      const start = px(win.bounds);
      let current = start;
      const move = moveEvent => {
        const dx = moveEvent.clientX - event.clientX;
        const dy = moveEvent.clientY - event.clientY;
        current = mode === 'move' ? { ...start, x: start.x + dx, y: start.y + dy } : { ...start, w: Math.max(240, start.w + dx), h: Math.max(160, start.h + dy) };
        place(node, current);
      };
      const stop = () => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', stop);
        if (current !== start) ctx.intent({ kind: mode === 'move' ? 'move-window' : 'resize-window', id: win.id, bounds: logical(current) });
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', stop);
    }
    return {
      name: 'plain',
      mount(rootNode) {
        layer = $('div', 'ob-plain-windows');
        bar = $('nav', 'ob-bar');
        bar.setAttribute('aria-label', 'Taskbar');
        toasts = $('div', 'ob-toasts');
        toasts.setAttribute('aria-live', 'polite');
        lock = $('div', 'ob-lock');
        rootNode.append(layer, bar, toasts, lock);
      },
      get windowLayer() { return layer; },
      renderLock(state) {
        lock.hidden = state.auth === 'desktop';
        if (lockKey === state.auth) return;
        lockKey = state.auth;
        const inner = $('div');
        const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        if (state.auth === 'locked') {
          const enter = button('Click or press Enter to sign in', 'ob-btn primary', () => ctx.intent({ kind: 'show-sign-in' }));
          inner.append($('h1', '', time), enter);
          lock.replaceChildren(inner);
          if (!lock.hidden) enter.focus({ preventScroll: true });
        } else if (state.auth === 'sign-in') {
          const signIn = button('Sign in', 'ob-btn primary', () => ctx.intent({ kind: 'sign-in' }));
          const dots = $('div', 'ob-dots', '••••••••••');
          dots.setAttribute('role', 'img');
          dots.setAttribute('aria-label', 'Password hidden. Pre-filled for this training demo.');
          inner.append($('h1', '', 'Training User'), dots, signIn);
          lock.replaceChildren(inner);
          signIn.focus({ preventScroll: true });
        }
      },
      renderShell(state) {
        bar.hidden = state.auth !== 'desktop';
        const barSignature = JSON.stringify([state.windows.map(win => [win.id, win.app, win.mode]), state.focusedWindowId, state.notifications.length]);
        if (barSignature !== barKey) {
          barKey = barSignature;
          bar.replaceChildren();
          for (const win of state.windows) {
            const focused = state.focusedWindowId === win.id;
            const label = `${titles.get(win.id) ?? win.app}${win.mode === 'minimized' ? ' (minimised)' : focused ? ' (active)' : ''}`;
            bar.append(button(label, `ob-btn${focused ? ' primary' : ''}`, () => ctx.intent({ kind: win.mode === 'minimized' ? 'restore' : focused ? 'minimize' : 'focus-window', id: win.id })));
          }
          bar.append(button(`Notifications (${state.notifications.length})`, 'ob-btn', () => ctx.intent({ kind: 'toggle-centre' })));
        }
        const toastSignature = JSON.stringify(state.notifications.map(note => note.id));
        if (toastSignature === toastKey) return;
        toastKey = toastSignature;
        toasts.replaceChildren();
        for (const note of state.notifications) {
          const content = noteContent(note);
          if (!content) continue;
          const card = $('div', 'ob-toast');
          const row = $('div', 'row');
          row.append(button('Open', 'ob-btn primary', () => ctx.intent({ kind: 'open-app', app: note.appId })), button('Dismiss', 'ob-btn', () => ctx.intent({ kind: 'dismiss-notification', id: note.id })));
          card.append($('b', '', `${content.app}: ${content.title}`), $('p', '', content.body), row);
          toasts.append(card);
        }
      },
      windowChrome(win, content, state) {
        const node = $('section', 'ob-win');
        node.setAttribute('role', 'group');
        node.setAttribute('aria-label', titles.get(win.id) ?? win.app);
        place(node, win.mode === 'expanded' ? work() : px(win.bounds));
        node.style.zIndex = String(10 + state.order.indexOf(win.id));
        node.hidden = win.mode === 'minimized';
        const bar2 = $('div', 'ob-titlebar');
        const expanded = win.mode === 'expanded';
        const cap = (label, glyph, intent) => {
          const node2 = button(glyph, 'ob-cap', () => ctx.intent(intent));
          node2.setAttribute('aria-label', label);
          return node2;
        };
        bar2.append($('span', 'ob-title', titles.get(win.id) ?? win.app),
          cap('Minimise', '–', { kind: 'minimize', id: win.id }),
          cap(expanded ? 'Restore' : 'Maximise', expanded ? '❐' : '▢', { kind: expanded ? 'restore' : 'expand', id: win.id }),
          cap('Close', '✕', { kind: 'close', id: win.id }));
        const body = $('div', 'ob-body');
        body.append(content);
        node.append(bar2, body);
        if (!expanded) {
          const grip = $('div', 'ob-grip');
          grip.setAttribute('aria-hidden', 'true');
          grip.addEventListener('pointerdown', event => gesture(event, 'resize', node, win));
          bar2.addEventListener('pointerdown', event => gesture(event, 'move', node, win));
          node.append(grip);
        }
        node.addEventListener('pointerdown', () => { if (state.focusedWindowId !== win.id) ctx.intent({ kind: 'focus-window', id: win.id }); }, true);
        return node;
      },
    };
  }

  // ---- render DesktopState ----
  function windowKeys(win, state, index) {
    const scene = state.scene;
    const content = JSON.stringify([win.app, win.contentStepId, win.folderId, win.selectedEntryId, win.tabId,
      scene.phase, scene.stepId, scene.path, scene.replayMode, scene.pendingActionId, win.app === 'notification-centre' ? state.notifications : null]);
    return { content, chrome: JSON.stringify([content, win.mode, win.bounds, state.focusedWindowId === win.id, index]) };
  }
  function buildContent(win, state) {
    const node = window.OceanApps?.render({
      window: win, state, scene: run.scene, profile: run.profile, creatureSrc: run.creatureSrc, os: SKIN_KEY,
      reducedMotion: run.reduced, proofAvailable: run.proofAvailable, intent: sendIntent, notification: noteContent,
    }) ?? null;
    if (node) return node;
    const fallback = $('div', '', 'This window is unavailable.');
    fallback.dataset.title = win.app;
    fallback.style.padding = '18px';
    return fallback;
  }
  function renderWindows(state) {
    const host = windowHost();
    const ids = new Set(state.windows.map(win => win.id));
    for (const [id, entry] of windows) {
      if (ids.has(id)) continue;
      entry.el.remove();
      windows.delete(id);
      titles.delete(id);
      addresses.delete(id);
    }
    for (const win of state.windows) {
      const keys = windowKeys(win, state, state.order.indexOf(win.id));
      let entry = windows.get(win.id);
      if (entry?.chromeKey === keys.chrome && entry.el.isConnected) continue;
      if (!entry || entry.contentKey !== keys.content) {
        const content = buildContent(win, state);
        titles.set(win.id, content.dataset.title ?? win.app);
        addresses.set(win.id, content.dataset.address ?? '');
        entry = { ...entry, content, contentKey: keys.content };
      }
      const hadFocus = !!entry.el?.contains(document.activeElement);
      const el = callSkin('windowChrome', win, entry.content, state);
      if (!(el instanceof Element)) continue;
      el.dataset.obWindow = win.id;
      if (entry.el) {
        if (entry.el.isConnected) entry.el.replaceWith(el); else host.append(el);
      } else {
        host.append(el);
      }
      windows.set(win.id, { ...entry, el, chromeKey: keys.chrome });
      if (run.active && (hadFocus || state.focusedWindowId === win.id && !entry.el)) focusWithin(el);
    }
  }
  function focusWithin(el) {
    const target = el.querySelector('[data-primary]:not(:disabled)') ?? el.querySelector('.oa button:not(:disabled)') ?? el;
    if (target === el) el.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  function renderCoach(state) {
    const { phase, stepId, replayMode, effectId } = state.scene;
    const scene = run.scene;
    let key = '';
    let message = null;
    let caption = null;
    let actions = [];
    if (state.auth === 'desktop') {
      const guided = replayMode === 'guided-safe' ? 'Safe path: find the safe choice. ' : '';
      if (phase === 'boot') message = scene.intro;
      else if (phase === 'lure' || phase === 'action') message = `${guided}${scene.steps.find(step => step.id === stepId)?.hint ?? ''}`;
      else if (phase === 'safe') message = scene.safePath ? 'You stopped it. Nothing was taken.' : scene.patched.note;
      else if (phase === 'attack') caption = effectId === null ? scene.attack.caption : scene.attack.effect;
      else if (phase === 'done') {
        message = 'Scene complete.';
        actions = [['Replay', { kind: 'replay', path: 'normal' }, true], ['Pick another creature', { kind: 'pick-another' }, false]];
      }
    }
    key = JSON.stringify([message, caption, actions.length]);
    captionNode.hidden = caption === null;
    if (caption !== null) captionNode.textContent = caption;
    if (key === coachKey) return;
    coachKey = key;
    coachNode.replaceChildren();
    coachNode.hidden = !message;
    if (!message) return;
    coachNode.append($('b', '', scene.title), $('span', '', message));
    for (const [label, intent, primary] of actions) {
      const node = $('button', `ob-btn${primary ? ' primary' : ''}`, label);
      node.type = 'button';
      node.addEventListener('click', () => sendIntent(intent));
      coachNode.append(node);
    }
  }
  function renderAll() {
    const { state } = run;
    root.dataset.auth = state.auth;
    root.dataset.phase = state.scene.phase;
    root.dataset.guided = state.scene.replayMode === 'guided-safe' ? '1' : '';
    root.classList.toggle('rm', run.reduced);
    root.classList.toggle('os-rm', run.reduced);
    root.classList.toggle('ocean-hit', state.scene.effectId !== null && state.scene.phase === 'attack');
    root.style.setProperty('--ob-bottom', `${Math.max(12, (root.clientHeight || window.innerHeight) - workRect().y - workRect().h + 12)}px`);
    callSkin('renderLock', state);
    callSkin('renderShell', state);
    const host = windowHost();
    renderWindows(state);
    host.inert = state.scene.phase === 'attack' || state.scene.phase === 'safe';
    renderCoach(state);
    root.inert = !run.active || run.suspended;
    ensureFocus();
  }
  function renderAndReport() {
    if (!run.state || !run.scene) return;
    try { renderAll(); } catch { /* A render fault must not stall the parent's switch procedure. */ }
    post({ type: 'rendered', runId: run.runId, revision: run.revision });
  }

  // ---- messages in ----
  function validDemoProfile(profile) {
    if (!hasKeys(profile, ['id', 'familyId', 'depthId', 'family', 'depth', 'creature', 'action', 'anchor']) ||
        !/^[a-z0-9-]{3,64}$/.test(profile.id) || !FAMILIES.has(profile.familyId) || !DEPTHS.has(profile.depthId) ||
        profile.id !== `${profile.familyId}-${profile.depthId}` || !text(profile.family, 80) || !text(profile.depth, 40) ||
        !text(profile.creature, 80) || !text(profile.action, 200)) return false;
    const a = profile.anchor;
    return hasKeys(a, ['id', 'name', 'year', 'victimAction', 'status']) && text(a.id, 64) && text(a.name, 120) && text(a.victimAction, 300) &&
      text(a.status, 32) && (a.year === null || Number.isInteger(a.year) && a.year >= 1000 && a.year <= 2100);
  }
  function handleSceneInit(message) {
    if (!hasKeys(message, ['type', 'version', 'profile', 'creatureSrc', 'reducedMotion'], ['proofAvailable']) || !validDemoProfile(message.profile) ||
        typeof message.reducedMotion !== 'boolean' || message.proofAvailable !== undefined && typeof message.proofAvailable !== 'boolean') return;
    const src = message.creatureSrc;
    if (src !== null && !(typeof src === 'string' && src.length <= MAX_CREATURE_SRC && /^data:image\/(?:gif|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(src))) return;
    const scene = window.OceanScenes?.get(message.profile.id, message.profile.anchor);
    if (!scene) return;
    run.profile = message.profile;
    run.scene = scene;
    run.creatureSrc = src;
    run.reduced = message.reducedMotion || reducedQuery?.matches === true;
    run.proofAvailable = message.proofAvailable !== false;
    root.dataset.depth = message.profile.depthId;
    root.dataset.family = message.profile.familyId;
    coachKey = '';
    for (const entry of windows.values()) entry.chromeKey = entry.contentKey = '';
    renderAndReport();
  }
  function validWindow(win) {
    return hasKeys(win, ['id', 'app', 'contentStepId', 'mode', 'bounds', 'folderId', 'selectedEntryId', 'tabId']) &&
      ID.test(win.id) && APPS.has(win.app) && typeof win.contentStepId === 'string' && STEP_ID.test(win.contentStepId) && MODES.has(win.mode) &&
      validBounds(win.bounds) && [win.folderId, win.selectedEntryId, win.tabId].every(id => nullable(id, value => typeof value === 'string' && ID.test(value)));
  }
  function parseState(value) {
    if (!hasKeys(value, ['v', 'runId', 'revision', 'auth', 'scene', 'windows', 'order', 'focusedWindowId', 'notifications', 'centreOpen']) ||
        value.v !== VERSION || !RUN_ID.test(value.runId) || !counter(value.revision) || !AUTHS.has(value.auth) || typeof value.centreOpen !== 'boolean') return null;
    const s = value.scene;
    if (!hasKeys(s, ['phase', 'stepId', 'path', 'replayMode', 'pendingActionId', 'deadlineMs', 'effectId', 'completedAt']) ||
        !PHASES.has(s.phase) || ![null, 'fell', 'safe'].includes(s.path) || !REPLAY_MODES.has(s.replayMode) ||
        !nullable(s.stepId, id => typeof id === 'string' && STEP_ID.test(id)) || !nullable(s.pendingActionId, id => typeof id === 'string' && STEP_ID.test(id)) ||
        !nullable(s.effectId, id => typeof id === 'string' && STEP_ID.test(id)) ||
        !nullable(s.deadlineMs, n => typeof n === 'number' && Number.isFinite(n) && n >= 0) || !nullable(s.completedAt, n => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return null;
    if (!Array.isArray(value.windows) || value.windows.length > MAX_WINDOWS || !value.windows.every(validWindow)) return null;
    const ids = value.windows.map(win => win.id);
    if (new Set(ids).size !== ids.length || !Array.isArray(value.order) || value.order.length > ids.length || new Set(value.order).size !== value.order.length ||
        !value.order.every(id => ids.includes(id)) || !nullable(value.focusedWindowId, id => ids.includes(id))) return null;
    if (!Array.isArray(value.notifications) || value.notifications.length > MAX_NOTIFICATIONS ||
        !value.notifications.every(note => hasKeys(note, ['id', 'appId', 'stepId']) && ID.test(note.id) && APPS.has(note.appId) && STEP_ID.test(note.stepId))) return null;
    const json = JSON.stringify(value);
    return new TextEncoder().encode(json).length <= MAX_STATE_BYTES ? JSON.parse(json) : null;
  }
  function handleDesktopState(message) {
    if (!hasKeys(message, ['type', 'version', 'runId', 'revision', 'active', 'state']) || !RUN_ID.test(message.runId) || !counter(message.revision) ||
        typeof message.active !== 'boolean') return;
    const state = parseState(message.state);
    if (!state || state.runId !== message.runId || state.revision !== message.revision) return;
    if (message.runId === run.runId && message.revision < run.revision) return;
    run.runId = message.runId;
    run.revision = message.revision;
    run.state = state;
    run.active = message.active;
    run.suspended = false;
    renderAndReport();
  }
  function handleSuspend(message) {
    if (!hasKeys(message, ['type', 'version', 'runId']) || !RUN_ID.test(message.runId)) return;
    run.suspended = true;
    root.inert = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    post({ type: 'suspended', runId: message.runId });
  }
  function onPortMessage(event) {
    const data = event.data;
    if (!record(data) || data.version !== VERSION) return;
    if (data.type === 'scene-init') handleSceneInit(data);
    else if (data.type === 'desktop-state') handleDesktopState(data);
    else if (data.type === 'suspend') handleSuspend(data);
  }
  window.addEventListener('message', event => {
    if (event.source !== window.parent || !record(event.data) || event.data.type !== 'ocean-shell-attach' ||
        (event.data.version !== 1 && event.data.version !== VERSION) || event.ports.length !== 1) return;
    port?.close();
    port = event.ports[0];
    port.onmessage = onPortMessage;
    port.start();
    // The handshake echoes the attach version so either side may still be on the older number.
    post({ type: 'ready', shell: SHELL }, event.data.version);
  });
  window.addEventListener('pagehide', () => port?.close(), { once: true });

  installSkin();
  root.append(coachNode, captionNode);
})();
