/*
 * Ocean skin: macOS (window.OceanSkins.mac). Plain script, no network, no external assets.
 * Contract: .planning/ocean-scenes/CONTRACT-V2.md ("Skin responsibilities"); hook docs: .planning/ocean-scenes/SKIN-HOOKS.md.
 *
 * API: mount(root, ctx), renderLock(state), renderShell(state), windowChrome(win, contentNode, state),
 *      toLogical(pxRect), fromLogical(bounds), work() -> {x,y,w,h} px work area (viewport minus the 28px menu bar and the dock),
 *      windowLayer (element created by mount; append windowChrome() results there), appIcon(app, sizePx).
 * ctx: { intent(intent), profile, reducedMotion, notification(n) -> {app,title,body,icon} }
 *      (describeNotification(n, state) -> {appLabel,title,body} is also accepted). The work area is owned by the skin (work()); ctx.work is not read.
 * Intents emitted (exact kinds/args): show-sign-in, sign-in, open-app{app}, focus-window{id}, move-window{id,bounds},
 *      resize-window{id,bounds}, minimize{id}, restore{id}, expand{id}, close{id}, choose{choiceId:'notification.open'},
 *      toggle-centre, dismiss-notification{id}. Bounds are logical 1000x600 integers. Drag/resize commit on pointer-up;
 *      arrow keys on the focused titlebar move (Shift: resize) in 20-unit steps.
 * Titles: a content node may carry data-title or data-os-title; otherwise the app label is used.
 *
 * CSS hooks for OS-neutral content (all scoped under .os-skin-mac; light and dark via prefers-color-scheme or root[data-theme]):
 *   Layout   .os-split (sidebar + content grid)  .os-content  .os-page (white web page area)  .os-status (status bar)
 *   Bars     .os-toolbar (Finder / Safari / Mail toolbar)  .os-toolbar-group  .os-toolbar-spacer  .os-nav-btn (back/forward)
 *            .os-address (path bar / Safari smart-search field)  .os-address-url (same, URL)  .os-tabstrip  .os-tab (.is-active)
 *   Sidebar  .os-sidebar  .os-sidebar-title  .os-sidebar-item (.is-active)
 *   Lists    .os-list  .os-row (.is-selected or aria-selected="true")  .os-row-head  .os-cell-muted
 *   Buttons  .os-btn  .os-btn-primary  .os-btn-danger  .os-btn-quiet  .os-link
 *   Surfaces .os-card (.os-card-title)  .os-field (read-only value box)  .os-dots  .os-avatar  .os-badge  .os-progress (> i)  .os-muted  .os-sr
 *   Callouts .os-warning  .os-danger  .os-success  .os-info
 */
(() => {
  'use strict';
  const NS = (window.OceanSkins = window.OceanSkins || {});
  const LOGICAL = { w: 1000, h: 600 };
  const MENU_H = 28;
  const DOCK_H = 88;
  const MIN_PX = { w: 320, h: 200 };
  const KEY_STEP = 20;
  const STYLE_ID = 'ocean-skin-mac-style';
  const APPS = {
    mail: 'Mail', browser: 'Safari', files: 'Finder', mfa: 'Authenticator',
    updates: 'Software Update', debrief: 'Training debrief', 'notification-centre': 'Notification Centre',
  };
  const PINNED = ['files', 'browser', 'mail'];
  const UNIFIED = new Set(['files', 'browser', 'mail']);
  const MENUS = {
    files: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'],
    browser: ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'],
    mail: ['File', 'Edit', 'View', 'Mailbox', 'Message', 'Format', 'Window', 'Help'],
  };
  const DEFAULT_MENUS = ['File', 'Edit', 'View', 'Window', 'Help'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const h = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };
  const button = (cls, label, text) => {
    const node = h('button', cls, text);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    return node;
  };
  const svg = (markup, cls) => {
    const node = h('span', cls);
    node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${markup}</svg>`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  };
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

  // ---- inline-SVG artwork (constant markup only; scene text always goes through textContent) ----
  const GLYPH = {
    apple: '<path fill="currentColor" stroke="none" d="M16.4 12.6c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.4.8s-1.8-.8-2.9-.8c-1.5 0-2.9.9-3.7 2.2-1.6 2.8-.4 6.8 1.1 9 .8 1.1 1.6 2.3 2.8 2.3 1.1 0 1.5-.7 2.9-.7s1.7.7 2.9.7c1.2 0 2-1.1 2.7-2.2.9-1.2 1.2-2.4 1.2-2.5-.1 0-2.3-.9-2.3-3.7zM14.2 6.1c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.6.6-1.1 1.7-.9 2.6 1 .1 2-.5 2.6-1.2z"/>',
    wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r=".8" fill="currentColor"/>',
    battery: '<rect x="2.5" y="8" width="16" height="8" rx="2.2"/><path d="M20.5 11v2"/><rect x="4.2" y="9.7" width="9" height="4.6" rx="1" fill="currentColor" stroke="none"/>',
    search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
    controls: '<rect x="3" y="5" width="18" height="6" rx="3"/><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/><rect x="3" y="13" width="18" height="6" rx="3"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    person: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const LIGHTS = {
    close: '<path d="M1.5 1.5l5 5M6.5 1.5l-5 5"/>',
    min: '<path d="M1 4h6"/>',
    zoom: '<path d="M1.8 6.2V1.8h4.4M6.2 1.8v4.4H1.8" fill="currentColor" stroke="none"/>',
  };
  const tile = (id, from, to, art) => `<defs><linearGradient id="osm-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="10.5" fill="url(#osm-${id})"/>${art}`;
  const APP_ART = {
    files: tile('f', '#6ccaff', '#1b72ee', '<path d="M2 12.5C2 6.7 6.7 2 12.5 2H24v44H12.5C6.7 46 2 41.3 2 35.5z" fill="#e9f6ff"/><path d="M24 2v44" stroke="#0e3d86" stroke-width="1.4" opacity=".5"/><path d="M15 17v6M33 17v6" stroke="#0e3d86" stroke-width="2.8" stroke-linecap="round"/><path d="M13 31c6 7.5 16 7.5 22 0" stroke="#0e3d86" stroke-width="2.6" fill="none" stroke-linecap="round"/>'),
    browser: tile('s', '#62d8ff', '#1670ef', '<circle cx="24" cy="24" r="16" fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"/><path d="M33.5 14.5L27 27l-12.5 6.5L21 21z" fill="#fff"/><path d="M33.5 14.5L27 27l-6-6z" fill="#ff453a"/>'),
    mail: tile('m', '#62c6ff', '#1a78f2', '<rect x="9" y="14" width="30" height="21" rx="3.5" fill="#fff"/><path d="M10 17.5l14 10 14-10" fill="none" stroke="#2c86ee" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'),
    mfa: tile('a', '#5fe08a', '#1f9d52', '<path d="M24 10l11 4v8c0 7.5-4.5 12.5-11 15-6.5-2.5-11-7.5-11-15v-8z" fill="#fff"/><path d="M18.5 24l4 4 7.5-8.5" fill="none" stroke="#1f9d52" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    updates: tile('u', '#9aa3ad', '#59616b', '<path d="M33 21a10 10 0 0 0-17.5-3.5M15 13v5h5M15 27a10 10 0 0 0 17.5 3.5M33 35v-5h-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    debrief: tile('d', '#3fb7cf', '#127c91', '<path d="M24 22v11" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="24" cy="15.5" r="2.2" fill="#fff"/>'),
    'notification-centre': tile('n', '#ff7a6d', '#e2362b', '<path d="M14 31V22a10 10 0 0 1 20 0v9l3 4H11z" fill="#fff"/><path d="M20 38a4 4 0 0 0 8 0z" fill="#fff"/>'),
  };
  const appIcon = (app, size = 20) => {
    const node = h('span', 'os-appicon');
    node.style.width = node.style.height = `${size}px`;
    node.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${APP_ART[app] || APP_ART.debrief}</svg>`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  };

  const DEPTH_TINT = {
    sunlight: ['#0f9d8a', 'rgba(15,157,138,.10)'], twilight: ['#1b8fb8', 'rgba(27,143,184,.10)'],
    midnight: ['#5468e0', 'rgba(84,104,224,.11)'], abyss: ['#9456d6', 'rgba(148,86,214,.11)'], trench: ['#b8509f', 'rgba(184,80,159,.12)'],
  };
  const LIGHT = '--os-text:#1d1d1f;--os-text2:#6e6e73;--os-surface:#ffffff;--os-layer:#f5f5f7;--os-bar:#f6f6f6;--os-titlebar:#e9e9eb;--os-side:rgba(236,236,238,.96);--os-stroke:rgba(0,0,0,.1);--os-stroke2:rgba(0,0,0,.2);--os-hover:rgba(0,0,0,.05);--os-press:rgba(0,0,0,.1);--os-select:rgba(0,0,0,.09);--os-btn:#ffffff;--os-btn-ink:#1d1d1f;--os-accent:#007aff;--os-accent2:#0a6bf0;--os-on-accent:#fff;--os-card:#ffffff;--os-glass:rgba(246,246,248,.62);--os-glass-solid:rgba(246,246,248,.86);--os-menu-ink:#111;--os-warn:rgba(255,204,0,.18);--os-warn-line:rgba(214,166,0,.5);--os-bad:rgba(255,59,48,.1);--os-bad-line:rgba(255,59,48,.4);--os-good:rgba(52,199,89,.14);--os-good-line:rgba(52,199,89,.45);--os-info:rgba(0,0,0,.04);--os-shadow:0 0 0 .5px rgba(0,0,0,.28),0 22px 60px rgba(0,0,0,.34),0 4px 12px rgba(0,0,0,.16);--os-shadow-idle:0 0 0 .5px rgba(0,0,0,.24),0 10px 30px rgba(0,0,0,.2);--os-light-off:#d4d4d6;color-scheme:light;';
  const DARK = '--os-text:#f5f5f7;--os-text2:#a1a1a6;--os-surface:#1e1e1f;--os-layer:#2a2a2c;--os-bar:#323234;--os-titlebar:#3a3a3c;--os-side:rgba(44,44,46,.96);--os-stroke:rgba(255,255,255,.1);--os-stroke2:rgba(255,255,255,.2);--os-hover:rgba(255,255,255,.07);--os-press:rgba(255,255,255,.12);--os-select:rgba(255,255,255,.12);--os-btn:#4a4a4c;--os-btn-ink:#f5f5f7;--os-accent:#0a84ff;--os-accent2:#2b8fff;--os-on-accent:#fff;--os-card:#2a2a2c;--os-glass:rgba(40,40,42,.6);--os-glass-solid:rgba(44,44,46,.88);--os-menu-ink:#f5f5f7;--os-warn:rgba(255,214,10,.16);--os-warn-line:rgba(255,214,10,.4);--os-bad:rgba(255,69,58,.16);--os-bad-line:rgba(255,69,58,.45);--os-good:rgba(48,209,88,.16);--os-good-line:rgba(48,209,88,.4);--os-info:rgba(255,255,255,.06);--os-shadow:0 0 0 .5px rgba(255,255,255,.18),0 22px 60px rgba(0,0,0,.6),0 4px 12px rgba(0,0,0,.3);--os-shadow-idle:0 0 0 .5px rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.4);--os-light-off:#58585a;color-scheme:dark;';
  const depthRules = Object.entries(DEPTH_TINT)
    .map(([id, [accent, tint]]) => `.os-skin-mac[data-depth="${id}"]{--os-depth:${accent};--os-depth-tint:${tint}}`).join('');

  const CSS = `
.os-skin-mac{${LIGHT}--os-font:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",system-ui,sans-serif;--os-depth:#007aff;--os-depth-tint:rgba(0,122,255,.08);font:400 13px/1.4 var(--os-font);color:var(--os-text);-webkit-font-smoothing:antialiased}
@media(prefers-color-scheme:dark){.os-skin-mac:not([data-theme="light"]){${DARK}}}
.os-skin-mac[data-theme="dark"]{${DARK}}
${depthRules}
.os-skin-mac *,.os-skin-mac *::before,.os-skin-mac *::after{box-sizing:border-box}
.os-skin-mac [hidden]{display:none!important}
:where(.os-skin-mac) button{font:inherit;color:inherit}
.os-skin-mac :focus-visible{outline:2px solid var(--os-depth);outline-offset:2px}
.os-skin-mac .os-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.os-skin-mac .os-appicon{display:inline-block;flex:0 0 auto}
.os-skin-mac .os-appicon svg{display:block;width:100%;height:100%}
.os-skin-mac .os-ic{display:inline-grid;place-items:center;width:16px;height:16px;flex:0 0 auto}
.os-skin-mac .os-ic svg{width:100%;height:100%}
.os-tint{position:absolute;inset:0;pointer-events:none;z-index:0;background:radial-gradient(130% 90% at 50% 105%,var(--os-depth-tint),transparent 70%),linear-gradient(180deg,transparent 55%,var(--os-depth-tint))}
.os-windows{position:absolute;inset:0;pointer-events:none}
.os-windows>*{pointer-events:auto}

/* windows */
.os-win{position:absolute;display:flex;flex-direction:column;overflow:hidden;background:var(--os-surface);color:var(--os-text);border-radius:10px;box-shadow:var(--os-shadow-idle);font:400 13px/1.4 var(--os-font);pointer-events:auto}
.os-win.is-focused{box-shadow:var(--os-shadow)}
.os-win.is-expanded{border-radius:0;box-shadow:none}
.os-win.is-minimised{display:none}
.os-win.os-opening{animation:os-win-open .24s cubic-bezier(.2,.9,.25,1)}
@keyframes os-win-open{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
.os-titlebar{position:relative;flex:0 0 auto;height:38px;display:flex;align-items:center;background:var(--os-titlebar);user-select:none;touch-action:none;cursor:default;color:var(--os-text2)}
.os-win.is-focused .os-titlebar{color:var(--os-text)}
.os-win[data-unified] .os-titlebar{background:var(--os-bar)}
.os-win[data-unified] .os-win-body{border-top-color:transparent}
.os-lights{position:relative;z-index:1;display:flex;gap:8px;padding:0 0 0 13px}
.os-light{display:grid;place-items:center;width:12px;height:12px;padding:0;border:.5px solid rgba(0,0,0,.18);border-radius:50%;background:var(--os-light-off);color:rgba(60,20,10,.75);cursor:default}
.os-light svg{width:8px;height:8px;stroke:currentColor;stroke-width:1.3;opacity:0}
.os-lights:hover .os-light svg,.os-lights:focus-within .os-light svg{opacity:1}
.os-win.is-focused .os-light[data-role="close"],.os-lights:hover .os-light[data-role="close"]{background:#ff5f57;border-color:#e0443e}
.os-win.is-focused .os-light[data-role="min"],.os-lights:hover .os-light[data-role="min"]{background:#febc2e;border-color:#dea123}
.os-win.is-focused .os-light[data-role="zoom"],.os-lights:hover .os-light[data-role="zoom"]{background:#28c840;border-color:#1aab29}
.os-light:active{filter:brightness(.8)}
.os-title{position:absolute;left:84px;right:84px;top:0;bottom:0;display:flex;align-items:center;justify-content:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;pointer-events:none}
.os-win-body{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--os-surface);border-top:.5px solid var(--os-stroke);overflow:hidden}
.os-win-body>*{flex:1 1 auto;min-height:0;min-width:0}
.os-rz{position:absolute;z-index:2}
.os-rz[data-edge="n"]{top:0;left:10px;right:10px;height:5px;cursor:ns-resize}
.os-rz[data-edge="s"]{bottom:0;left:10px;right:10px;height:5px;cursor:ns-resize}
.os-rz[data-edge="e"]{right:0;top:10px;bottom:10px;width:5px;cursor:ew-resize}
.os-rz[data-edge="w"]{left:0;top:10px;bottom:10px;width:5px;cursor:ew-resize}
.os-rz[data-edge="ne"]{top:0;right:0;width:10px;height:10px;cursor:nesw-resize}
.os-rz[data-edge="nw"]{top:0;left:0;width:10px;height:10px;cursor:nwse-resize}
.os-rz[data-edge="se"]{bottom:0;right:0;width:10px;height:10px;cursor:nwse-resize}
.os-rz[data-edge="sw"]{bottom:0;left:0;width:10px;height:10px;cursor:nesw-resize}

/* hooks: bars */
.os-skin-mac .os-split{display:grid;grid-template-columns:var(--os-sidebar-w,172px) minmax(0,1fr);min-height:0}
.os-skin-mac .os-content{min-width:0;min-height:0;overflow:auto}
.os-skin-mac .os-page{${LIGHT}background:#fff;color:#1d1d1f;overflow:auto}
.os-skin-mac .os-status{padding:4px 12px;border-top:.5px solid var(--os-stroke);font-size:11.5px;color:var(--os-text2);text-align:center;background:var(--os-surface)}
.os-skin-mac .os-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 12px 8px;background:var(--os-bar);border-bottom:.5px solid var(--os-stroke2)}
.os-skin-mac .os-toolbar-group{display:flex;align-items:center;gap:6px}
.os-skin-mac .os-toolbar-spacer{flex:1}
.os-skin-mac .os-toolbar .os-btn{background:var(--os-hover);box-shadow:none;border-color:transparent;padding:3px 10px}
.os-skin-mac .os-toolbar .os-btn:hover{background:var(--os-select)}
.os-skin-mac .os-toolbar .os-btn-primary{background:var(--os-accent);color:var(--os-on-accent)}
.os-skin-mac .os-nav-btn{display:inline-grid;place-items:center;width:30px;height:24px;border:0;border-radius:6px;background:var(--os-hover);color:var(--os-text);cursor:default}
.os-skin-mac .os-nav-btn:hover{background:var(--os-select)}
.os-skin-mac .os-nav-btn:disabled{opacity:.4}
.os-skin-mac .os-address{flex:1;min-width:120px;display:flex;align-items:center;justify-content:center;gap:6px;height:26px;padding:0 12px;border:0;border-radius:7px;background:var(--os-hover);color:var(--os-text);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.os-skin-mac .os-address-url{background:var(--os-select)}
.os-skin-mac .os-tabstrip{display:flex;align-items:center;gap:4px;padding:4px 12px;background:var(--os-bar);border-bottom:.5px solid var(--os-stroke)}
.os-skin-mac .os-tab{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;max-width:260px;height:24px;padding:0 12px;border:0;border-radius:6px;background:transparent;color:var(--os-text2);font-size:12px;cursor:default}
.os-skin-mac .os-tab.is-active{background:var(--os-surface);color:var(--os-text);box-shadow:0 .5px 1.5px rgba(0,0,0,.2)}
.os-skin-mac .os-sidebar{display:flex;flex-direction:column;gap:1px;padding:10px 10px;background:var(--os-side);border-right:.5px solid var(--os-stroke);overflow:auto}
.os-skin-mac .os-sidebar-title{padding:8px 8px 3px;font-size:11px;font-weight:600;color:var(--os-text2)}
.os-skin-mac .os-sidebar-item{display:flex;align-items:center;gap:8px;min-height:26px;padding:3px 8px;border:0;border-radius:6px;background:transparent;color:var(--os-text);font-size:13px;text-align:left;cursor:default}
.os-skin-mac .os-sidebar-item:hover{background:var(--os-hover)}
.os-skin-mac .os-sidebar-item.is-active{background:var(--os-select)}
.os-skin-mac .os-list{display:flex;flex-direction:column;overflow:auto;padding:2px 0}
.os-skin-mac .os-row{display:grid;grid-template-columns:minmax(0,2.2fr) 1.2fr 1.2fr .8fr;gap:8px;align-items:center;min-height:26px;padding:3px 14px;margin:0 8px;border:0;border-radius:6px;background:transparent;color:var(--os-text);font-size:12.5px;text-align:left;width:calc(100% - 16px);cursor:default}
.os-skin-mac .os-row:hover{background:var(--os-hover)}
.os-skin-mac .os-row.is-selected,.os-skin-mac .os-row[aria-selected="true"]{background:var(--os-select)}
.os-skin-mac .os-win.is-focused .os-row.is-selected,.os-skin-mac .os-win.is-focused .os-row[aria-selected="true"]{background:var(--os-accent);color:var(--os-on-accent)}
.os-skin-mac .os-win.is-focused .os-row[aria-selected="true"] .os-cell-muted{color:rgba(255,255,255,.8)}
.os-skin-mac .os-row-head{min-height:24px;color:var(--os-text2);font-size:11.5px;border-bottom:.5px solid var(--os-stroke);border-radius:0;pointer-events:none}
.os-skin-mac .os-cell-muted{color:var(--os-text2)}

/* hooks: buttons and surfaces */
.os-skin-mac .os-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:3px 14px;min-height:22px;border:.5px solid var(--os-stroke);border-radius:6px;background:var(--os-btn);color:var(--os-btn-ink);box-shadow:0 .5px 1px rgba(0,0,0,.22);font:400 13px/1.4 var(--os-font);cursor:default}
.os-skin-mac .os-btn:active{filter:brightness(.93)}
.os-skin-mac .os-btn:disabled{opacity:.5}
.os-skin-mac .os-btn-primary{background:linear-gradient(180deg,#3d9bff,var(--os-accent2));border-color:transparent;color:var(--os-on-accent)}
.os-skin-mac .os-btn-danger{background:linear-gradient(180deg,#ff6a5f,#f0372c);border-color:transparent;color:#fff}
.os-skin-mac .os-btn-quiet{background:transparent;border-color:transparent;box-shadow:none}
.os-skin-mac .os-btn-quiet:hover{background:var(--os-hover)}
.os-skin-mac .os-link{display:inline;padding:0;border:0;background:none;color:var(--os-accent);font:inherit;cursor:pointer}
.os-skin-mac .os-link:hover{text-decoration:underline}
.os-skin-mac .os-card{padding:16px 18px;border:.5px solid var(--os-stroke);border-radius:12px;background:var(--os-card);box-shadow:0 1px 4px rgba(0,0,0,.1)}
.os-skin-mac .os-card-title{margin:0 0 6px;font-size:17px;font-weight:600}
.os-skin-mac .os-field{display:flex;align-items:center;gap:8px;min-height:24px;padding:3px 8px;border:.5px solid var(--os-stroke2);border-radius:6px;background:var(--os-surface);box-shadow:inset 0 .5px 1px rgba(0,0,0,.1);color:var(--os-text)}
.os-skin-mac .os-dots{letter-spacing:3px;font-size:16px;line-height:1}
.os-skin-mac .os-avatar{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;background:linear-gradient(180deg,#a3a8b4,#6f7480);color:#fff;font-weight:600}
.os-skin-mac .os-badge{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--os-select);font-size:11.5px}
.os-skin-mac .os-progress{height:6px;border-radius:99px;background:var(--os-select);overflow:hidden}
.os-skin-mac .os-progress>i{display:block;height:100%;width:0;background:var(--os-accent);border-radius:99px}
.os-skin-mac .os-muted{color:var(--os-text2)}
.os-skin-mac .os-warning,.os-skin-mac .os-danger,.os-skin-mac .os-success,.os-skin-mac .os-info{padding:9px 12px;border:.5px solid;border-radius:8px;color:var(--os-text)}
.os-skin-mac .os-warning{background:var(--os-warn);border-color:var(--os-warn-line)}
.os-skin-mac .os-danger{background:var(--os-bad);border-color:var(--os-bad-line)}
.os-skin-mac .os-success{background:var(--os-good);border-color:var(--os-good-line)}
.os-skin-mac .os-info{background:var(--os-info);border-color:var(--os-stroke)}

/* menu bar and dock */
.os-shell{position:absolute;inset:0;pointer-events:none;z-index:2000}
.os-menubar{position:absolute;left:0;right:0;top:0;height:${MENU_H}px;display:flex;align-items:center;justify-content:space-between;padding:0 8px;background:var(--os-glass);backdrop-filter:blur(30px) saturate(1.8);color:var(--os-menu-ink);pointer-events:auto;user-select:none;font-size:13px}
.os-menu-left,.os-menu-right{display:flex;align-items:center;gap:2px;min-width:0}
.os-menu-item{display:flex;align-items:center;height:22px;padding:0 9px;border-radius:5px;white-space:nowrap}
.os-menu-item b{font-weight:700}
.os-menu-apple .os-ic{width:15px;height:15px}
.os-menu-status{display:grid;place-items:center;height:22px;padding:0 7px}
.os-menu-status .os-ic{width:16px;height:16px}
.os-menu-clock{border:0;background:transparent;cursor:default;position:relative}
.os-menu-clock:hover,.os-menu-clock[aria-expanded="true"]{background:var(--os-press)}
.os-dock{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;align-items:flex-end;gap:6px;max-width:calc(100% - 16px);padding:6px 8px;border:.5px solid rgba(255,255,255,.4);border-radius:22px;background:rgba(246,246,248,.3);backdrop-filter:blur(26px) saturate(1.2);box-shadow:0 8px 28px rgba(0,0,0,.28),inset 0 0 0 .5px rgba(255,255,255,.25);pointer-events:auto;user-select:none}
.os-dock-item{position:relative;display:grid;place-items:center;width:52px;height:56px;padding:0 0 4px;border:0;background:transparent;transform-origin:50% 100%;transition:transform .14s cubic-bezier(.2,.9,.3,1)}
.os-dock-item:hover,.os-dock-item:focus-visible{transform:scale(1.28) translateY(-3px)}
.os-dock-item:active .os-appicon{filter:brightness(.8)}
.os-dock-item::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);padding:3px 10px;border-radius:6px;background:var(--os-glass-solid);color:var(--os-menu-ink);font-size:12px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .1s ease .15s}
.os-dock-item:hover::after,.os-dock-item:focus-visible::after{opacity:1}
.os-dock-dot{position:absolute;bottom:-1px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--os-menu-ink);opacity:.8}
.os-dock-item:not(.is-running) .os-dock-dot{display:none}
.os-dock-sep{align-self:center;width:1px;height:44px;margin:0 3px;background:rgba(255,255,255,.45)}
.os-dock-thumb{position:relative;display:grid;place-items:center;width:64px;height:44px;border-radius:5px;background:var(--os-surface);box-shadow:0 2px 6px rgba(0,0,0,.35),0 0 0 .5px rgba(0,0,0,.3)}
.os-dock-thumb .os-appicon{position:absolute;right:-6px;bottom:-6px}

/* banner, notification centre */
.os-overlay{position:absolute;inset:0;pointer-events:none;z-index:2100}
.os-scrim{position:absolute;inset:0;pointer-events:auto}
.os-toast-host{position:absolute;right:12px;top:${MENU_H + 8}px;width:min(344px,calc(100% - 24px));display:flex;flex-direction:column;gap:8px;pointer-events:none}
.os-toast{display:flex;gap:10px;align-items:flex-start;pointer-events:auto;padding:11px 12px;border:.5px solid var(--os-stroke);border-radius:16px;background:var(--os-glass-solid);backdrop-filter:blur(40px) saturate(1.8);box-shadow:0 10px 34px rgba(0,0,0,.3),0 0 0 .5px rgba(0,0,0,.1);color:var(--os-text)}
.os-toast-host .os-toast{animation:os-toast-in .4s cubic-bezier(.2,.9,.25,1)}
@keyframes os-toast-in{from{opacity:0;transform:translateX(30px) scale(.97)}to{opacity:1;transform:none}}
.os-toast-text{flex:1;min-width:0}
.os-toast-meta{display:flex;justify-content:space-between;gap:8px;font-size:11px;font-weight:600;letter-spacing:.02em;color:var(--os-text2);text-transform:uppercase}
.os-toast strong{display:block;margin-top:1px;font-size:13px;font-weight:600}
.os-toast p{margin:1px 0 0;font-size:12.5px;color:var(--os-text2)}
.os-toast-side{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.os-toast-side .os-btn{padding:2px 12px;font-size:12px;border-radius:999px;background:var(--os-select);box-shadow:none;border-color:transparent}
.os-toast-x{display:grid;place-items:center;width:18px;height:18px;border:0;border-radius:50%;background:var(--os-select);color:var(--os-text2);cursor:default}
.os-toast-x .os-ic{width:9px;height:9px}
.os-flyout{position:absolute;pointer-events:auto;background:var(--os-glass-solid);backdrop-filter:blur(40px) saturate(1.8);border:.5px solid var(--os-stroke2);border-radius:18px;box-shadow:0 16px 48px rgba(0,0,0,.32);color:var(--os-text);animation:os-fly-in .24s cubic-bezier(.2,.9,.25,1)}
@keyframes os-fly-in{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
.os-centre{right:8px;top:${MENU_H + 8}px;bottom:${DOCK_H}px;width:min(360px,calc(100% - 16px));display:flex;flex-direction:column;padding:14px}
.os-centre-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.os-centre-head h2{margin:0;font-size:17px;font-weight:700}
.os-centre-list{display:flex;flex-direction:column;gap:8px;overflow:auto}
.os-centre-list .os-toast{background:var(--os-card);box-shadow:0 .5px 3px rgba(0,0,0,.14);backdrop-filter:none}
.os-centre-empty{padding:28px 0;text-align:center;color:var(--os-text2)}

/* lock and login */
.os-lock{position:absolute;inset:0;z-index:3000;overflow:hidden;color:#fff;font-family:var(--os-font);user-select:none;cursor:default;pointer-events:auto}
.os-lock:focus-visible{outline-offset:-4px}
.os-lock-bg{position:absolute;inset:-4%;background:radial-gradient(70% 60% at 22% 28%,#ffb36b 0,transparent 60%),radial-gradient(60% 70% at 82% 72%,#6672ff 0,transparent 62%),radial-gradient(50% 50% at 55% 55%,#b44f9c 0,transparent 70%),linear-gradient(160deg,#35267a,#b24f7e 60%,#ff9e66)}
.os-lock[data-mode="sign-in"] .os-lock-bg{filter:blur(22px) brightness(.85)}
.os-lock-clock{position:absolute;left:0;right:0;top:7%;text-align:center;text-shadow:0 1px 20px rgba(0,0,0,.18)}
.os-lock-date{font:600 clamp(18px,2.3vw,26px)/1.3 var(--os-font);opacity:.92}
.os-lock-time{font:700 clamp(84px,13vw,140px)/1 var(--os-font);letter-spacing:-.03em;opacity:.92}
.os-lock-bottom{position:absolute;left:0;right:0;bottom:7%;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.os-lock-avatar{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:linear-gradient(180deg,#b6bac6,#7d828f);box-shadow:0 2px 12px rgba(0,0,0,.3);color:#fff}
.os-lock-avatar svg{width:60%;height:60%;stroke-width:1.3}
.os-lock-name{font:600 15px/1.2 var(--os-font)}
.os-lock-hint{font-size:13px;opacity:.85;animation:os-hint 2.4s ease-in-out infinite alternate}
@keyframes os-hint{from{opacity:.5}to{opacity:.95}}
.os-signin{position:absolute;left:50%;top:50%;transform:translate(-50%,-30%);display:flex;flex-direction:column;align-items:center;text-align:center;width:min(300px,calc(100% - 32px))}
.os-signin .os-lock-avatar{width:84px;height:84px;margin-bottom:10px}
.os-signin-pill{display:flex;align-items:center;width:184px;height:28px;margin-top:10px;padding:0 3px 0 12px;border:.5px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(255,255,255,.26);backdrop-filter:blur(20px)}
.os-signin-dots{flex:1;display:flex;gap:5px;align-items:center}
.os-signin-dots i{display:block;width:6px;height:6px;border-radius:50%;background:#fff}
.os-signin-go{display:grid;place-items:center;width:22px;height:22px;border:0;border-radius:50%;background:rgba(255,255,255,.85);color:#222;cursor:pointer}
.os-signin-go:hover{background:#fff}
.os-signin-go .os-ic{width:12px;height:12px}
.os-signin-note{margin:14px 0 0;font-size:12px;opacity:.85}

@media(prefers-reduced-motion:reduce){.os-skin-mac *{animation:none!important;transition:none!important}}
.os-skin-mac.os-rm *{animation:none!important;transition:none!important}
`;

  // ---- skin state ----
  let root = null;
  let ctx = null;
  const layers = {};
  const chromes = new Map();
  const seen = new Set();
  const clocks = new Set();
  const lockClocks = new Set();
  const keys = new Map();
  const sigs = {};
  let lastState = null;
  let lockMode = null;

  const emit = intent => { if (ctx && typeof ctx.intent === 'function') ctx.intent(intent); };
  const label = app => APPS[app] || 'App';
  const pad = n => String(n).padStart(2, '0');
  const timeText = (now, withMeridiem) => {
    const hours = now.getHours();
    const hour12 = hours % 12 || 12;
    return withMeridiem ? `${hour12}:${pad(now.getMinutes())} ${hours < 12 ? 'AM' : 'PM'}` : `${hour12}:${pad(now.getMinutes())}`;
  };
  const menuClock = now => `${DAYS[now.getDay()].slice(0, 3)} ${now.getDate()} ${MONTHS[now.getMonth()].slice(0, 3)}  ${timeText(now, true)}`;
  const dateLong = now => `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  const register = (set, node, format) => { node.textContent = format(new Date()); set.add({ node, format }); };
  function tickClocks() {
    const now = new Date();
    for (const set of [clocks, lockClocks]) for (const entry of set) entry.node.textContent = entry.format(now);
  }

  // ---- work area and logical mapping ----
  const viewport = () => ({ w: (root && root.clientWidth) || window.innerWidth || 1280, h: (root && root.clientHeight) || window.innerHeight || 720 });
  function work() {
    const v = viewport();
    return { x: 0, y: MENU_H, w: v.w, h: Math.max(1, v.h - MENU_H - DOCK_H) };
  }
  function fromLogical(bounds) {
    const area = work();
    return { x: area.x + bounds.x * area.w / LOGICAL.w, y: area.y + bounds.y * area.h / LOGICAL.h, w: bounds.w * area.w / LOGICAL.w, h: bounds.h * area.h / LOGICAL.h };
  }
  function toLogical(rect) {
    const area = work();
    const w = clamp(Math.round(rect.w * LOGICAL.w / area.w), 1, LOGICAL.w);
    const hh = clamp(Math.round(rect.h * LOGICAL.h / area.h), 1, LOGICAL.h);
    return {
      x: clamp(Math.round((rect.x - area.x) * LOGICAL.w / area.w), 0, LOGICAL.w - w),
      y: clamp(Math.round((rect.y - area.y) * LOGICAL.h / area.h), 0, LOGICAL.h - hh),
      w, h: hh,
    };
  }

  // ---- mount ----
  function mount(rootNode, context) {
    root = rootNode;
    ctx = context || {};
    root.classList.add('os-root', 'os-skin-mac');
    root.dataset.skin = 'mac';
    if (ctx.reducedMotion) root.classList.add('os-rm');
    if (ctx.profile && ctx.profile.depthId && !root.dataset.depth) root.dataset.depth = ctx.profile.depthId;
    if (!document.getElementById(STYLE_ID)) {
      const style = h('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.append(style);
    }
    layers.tint = h('div', 'os-tint');
    layers.windows = h('div', 'os-windows');
    layers.shell = h('div', 'os-shell');
    layers.overlay = h('div', 'os-overlay');
    layers.popups = h('div');
    layers.popups.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    layers.toastHost = h('div', 'os-toast-host');
    layers.toastHost.setAttribute('role', 'status');
    layers.toastHost.setAttribute('aria-live', 'polite');
    layers.overlay.append(layers.popups, layers.toastHost);
    layers.lock = h('div', 'os-lock');
    layers.lock.hidden = true;
    root.append(layers.tint, layers.windows, layers.shell, layers.overlay, layers.lock);
    skin.windowLayer = layers.windows;
    layers.lock.addEventListener('click', () => { if (lockMode === 'locked') emit({ kind: 'show-sign-in' }); });
    layers.lock.addEventListener('keydown', event => {
      const onButton = event.target && event.target.tagName === 'BUTTON';
      if (lockMode === 'locked' && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault?.(); emit({ kind: 'show-sign-in' }); }
      else if (lockMode === 'sign-in' && event.key === 'Enter' && !onButton) { event.preventDefault?.(); emit({ kind: 'sign-in' }); }
    });
    layers.overlay.addEventListener('keydown', event => {
      if (event.key === 'Escape' && lastState && lastState.centreOpen) emit({ kind: 'toggle-centre' });
    });
    window.addEventListener('resize', relayoutWindows);
    setInterval(tickClocks, 15000);
  }

  // ---- lock and login ----
  function renderLock(state) {
    const mode = state.auth;
    layers.windows.hidden = mode !== 'desktop';
    if (mode === 'desktop') {
      layers.lock.hidden = true;
      lockMode = null;
      return;
    }
    layers.lock.hidden = false;
    if (mode === lockMode) return;
    lockMode = mode;
    lockClocks.clear();
    const lock = layers.lock;
    lock.replaceChildren();
    lock.dataset.mode = mode;
    lock.removeAttribute('role');
    lock.removeAttribute('tabindex');
    lock.removeAttribute('aria-label');
    const clock = h('div', 'os-lock-clock');
    const date = h('div', 'os-lock-date');
    const time = h('div', 'os-lock-time');
    register(lockClocks, date, dateLong);
    register(lockClocks, time, now => timeText(now, false));
    clock.append(date, time);
    lock.append(h('div', 'os-lock-bg'), clock);
    if (mode === 'locked') {
      lock.setAttribute('role', 'button');
      lock.setAttribute('tabindex', '0');
      lock.setAttribute('aria-label', 'Locked. Click or press Enter to sign in');
      const bottom = h('div', 'os-lock-bottom');
      bottom.append(svg(GLYPH.person, 'os-lock-avatar'), h('div', 'os-lock-name', 'Training User'), h('div', 'os-lock-hint', 'Click or press Enter to sign in'));
      lock.append(bottom);
      if (lock.focus) lock.focus({ preventScroll: true });
      return;
    }
    const box = h('div', 'os-signin');
    const dots = h('div', 'os-signin-dots');
    dots.setAttribute('role', 'img');
    dots.setAttribute('aria-label', 'Password, filled in for this demo');
    for (let i = 0; i < 9; i += 1) dots.append(h('i'));
    const go = button('os-signin-go', 'Sign in');
    go.append(svg(GLYPH.arrow, 'os-ic'));
    go.addEventListener('click', () => emit({ kind: 'sign-in' }));
    const pill = h('div', 'os-signin-pill');
    pill.append(dots, go);
    box.append(svg(GLYPH.person, 'os-lock-avatar'), h('div', 'os-lock-name', 'Training User'), pill,
      h('p', 'os-signin-note', 'Demo account. The password is filled in for you; nothing is typed or stored.'));
    lock.append(box);
    if (go.focus) go.focus({ preventScroll: true });
  }

  // ---- shell (menu bar, dock, banner, notification centre) ----
  function remember(key, node) {
    node.dataset.key = key;
    keys.set(key, node);
    return node;
  }
  function rebuild(container, build) {
    const active = document.activeElement;
    const key = active && active.dataset ? active.dataset.key : null;
    container.replaceChildren();
    build(container);
    const next = key && keys.get(key);
    if (next && next.focus) next.focus({ preventScroll: true });
  }
  function frontmostApp(state) {
    const front = state.windows.find(win => win.id === state.focusedWindowId && win.mode !== 'minimized');
    return front ? front.app : 'files';
  }
  function appGroups(state) {
    const apps = [...PINNED];
    for (const win of state.windows) if (!apps.includes(win.app)) apps.push(win.app);
    return apps.map(app => {
      const wins = state.windows.filter(win => win.app === app);
      const ranked = [...wins].sort((a, b) => state.order.indexOf(b.id) - state.order.indexOf(a.id));
      const visible = ranked.find(win => win.mode !== 'minimized');
      return { app, target: visible || ranked[0] || null, running: wins.length > 0 };
    });
  }
  function activate(group) {
    const target = group.target;
    if (!target) { if (PINNED.includes(group.app)) emit({ kind: 'open-app', app: group.app }); return; }
    emit({ kind: target.mode === 'minimized' ? 'restore' : 'focus-window', id: target.id });
  }
  function drawMenuBar(bar, state) {
    const front = frontmostApp(state);
    const left = h('div', 'os-menu-left');
    left.setAttribute('aria-hidden', 'true');
    const apple = h('span', 'os-menu-item os-menu-apple');
    apple.append(svg(GLYPH.apple, 'os-ic'));
    left.append(apple, h('span', 'os-menu-item'));
    left.lastChild.append(h('b', '', label(front)));
    for (const name of MENUS[front] || DEFAULT_MENUS) left.append(h('span', 'os-menu-item', name));
    const count = state.notifications.length;
    const right = h('div', 'os-menu-right');
    const status = h('div', 'os-menu-right');
    status.setAttribute('aria-hidden', 'true');
    for (const name of ['battery', 'wifi', 'search', 'controls']) {
      const item = h('span', 'os-menu-status');
      item.append(svg(GLYPH[name], 'os-ic'));
      status.append(item);
    }
    const clock = remember('clock', button('os-menu-item os-menu-clock', `${count ? `${count} notification${count === 1 ? '' : 's'}. ` : ''}Notification Centre`));
    clock.setAttribute('aria-expanded', state.centreOpen ? 'true' : 'false');
    const text = h('span');
    register(clocks, text, menuClock);
    clock.append(text);
    clock.addEventListener('click', () => emit({ kind: 'toggle-centre' }));
    right.append(status, clock);
    bar.append(left, right);
  }
  function drawDock(dock, state) {
    const groups = appGroups(state);
    for (const group of groups) {
      const name = label(group.app);
      const btn = remember(`dock-${group.app}`, button(`os-dock-item${group.running ? ' is-running' : ''}`, group.running ? name : `${name}, pinned`));
      btn.dataset.tip = name;
      btn.append(appIcon(group.app, 48), h('span', 'os-dock-dot'));
      btn.addEventListener('click', () => activate(group));
      dock.append(btn);
    }
    const minimised = state.windows.filter(win => win.mode === 'minimized');
    if (!minimised.length) return;
    dock.append(h('span', 'os-dock-sep'));
    for (const win of minimised) {
      const btn = remember(`dock-min-${win.id}`, button('os-dock-item', `Restore ${label(win.app)} window`));
      btn.dataset.tip = label(win.app);
      const thumb = h('span', 'os-dock-thumb');
      thumb.append(appIcon(win.app, 30));
      btn.append(thumb);
      btn.addEventListener('click', () => emit({ kind: 'restore', id: win.id }));
      dock.append(btn);
    }
  }
  function describe(notification, state) {
    const info = (typeof ctx.notification === 'function' && ctx.notification(notification))
      || (typeof ctx.describeNotification === 'function' && ctx.describeNotification(notification, state)) || {};
    return {
      app: APPS[notification.appId] ? notification.appId : (info.icon || 'debrief'),
      appLabel: info.app || info.appLabel || label(notification.appId),
      title: info.title || 'New notification',
      body: info.body || '',
    };
  }
  function toastCard(notification, state, keyPrefix) {
    const info = describe(notification, state);
    const card = h('div', 'os-toast');
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', `Notification from ${info.appLabel}`);
    const text = h('div', 'os-toast-text');
    const meta = h('div', 'os-toast-meta');
    meta.append(h('span', '', info.appLabel), h('span', '', 'now'));
    text.append(meta, h('strong', '', info.title));
    if (info.body) text.append(h('p', '', info.body));
    const open = remember(`${keyPrefix}-o-${notification.id}`, button('os-btn', '', 'Open'));
    open.addEventListener('click', event => { event.stopPropagation(); emit({ kind: 'choose', choiceId: 'notification.open' }); });
    const close = remember(`${keyPrefix}-x-${notification.id}`, button('os-toast-x', `Dismiss notification from ${info.appLabel}`));
    close.append(svg(GLYPH.close, 'os-ic'));
    close.addEventListener('click', event => { event.stopPropagation(); emit({ kind: 'dismiss-notification', id: notification.id }); });
    const side = h('div', 'os-toast-side');
    side.append(close, open);
    card.append(appIcon(info.app, 38), text, side);
    card.addEventListener('click', event => {
      if (!(event.target && event.target.closest && event.target.closest('button'))) emit({ kind: 'choose', choiceId: 'notification.open' });
    });
    return card;
  }
  function drawPopups(box, state) {
    if (!state.centreOpen) return;
    const scrim = h('div', 'os-scrim');
    scrim.addEventListener('click', () => emit({ kind: 'toggle-centre' }));
    const panel = h('div', 'os-flyout os-centre');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Notification Centre');
    const head = h('div', 'os-centre-head');
    head.append(h('h2', '', 'Notification Centre'));
    if (state.notifications.length) {
      const clear = remember('centre-clear', button('os-btn os-btn-quiet', '', 'Clear all'));
      clear.addEventListener('click', () => { for (const n of state.notifications) emit({ kind: 'dismiss-notification', id: n.id }); });
      head.append(clear);
    }
    const list = h('div', 'os-centre-list');
    if (state.notifications.length) for (const n of [...state.notifications].reverse()) list.append(toastCard(n, state, 'centre'));
    else list.append(h('div', 'os-centre-empty', 'No new notifications'));
    panel.append(head, list);
    box.append(scrim, panel);
  }
  function renderShell(state) {
    lastState = state;
    const desktop = state.auth === 'desktop';
    layers.shell.hidden = layers.overlay.hidden = layers.windows.hidden = !desktop;
    if (!desktop) return;
    const latest = state.notifications[state.notifications.length - 1] || null;
    const notes = state.notifications.map(n => `${n.id}:${n.appId}:${n.stepId}`).join('|');
    const barSig = JSON.stringify([state.centreOpen, notes, state.focusedWindowId, state.order, state.windows.map(w => [w.id, w.app, w.mode])]);
    if (sigs.bar !== barSig) {
      sigs.bar = barSig;
      clocks.clear();
      rebuild(layers.shell, shell => {
        const bar = h('header', 'os-menubar');
        bar.setAttribute('aria-label', 'Menu bar');
        drawMenuBar(bar, state);
        const dock = h('nav', 'os-dock');
        dock.setAttribute('aria-label', 'Dock');
        drawDock(dock, state);
        shell.append(bar, dock);
      });
    }
    const toastSig = JSON.stringify([state.centreOpen, latest]);
    if (sigs.toast !== toastSig) {
      sigs.toast = toastSig;
      rebuild(layers.toastHost, host => { if (latest && !state.centreOpen) host.append(toastCard(latest, state, 'toast')); });
    }
    const popSig = JSON.stringify([state.centreOpen, notes]);
    if (sigs.pop !== popSig) {
      sigs.pop = popSig;
      rebuild(layers.popups, box => drawPopups(box, state));
    }
  }

  // ---- window chrome ----
  function place(el, bounds, expanded) {
    const rect = expanded ? work() : fromLogical(bounds);
    el.style.left = `${Math.round(rect.x)}px`;
    el.style.top = `${Math.round(rect.y)}px`;
    el.style.width = `${Math.round(rect.w)}px`;
    el.style.height = `${Math.round(rect.h)}px`;
  }
  function relayoutWindows() {
    for (const entry of chromes.values()) place(entry.el, entry.current, entry.expanded);
  }
  function titleOf(win, contentNode) {
    const attr = name => (contentNode && contentNode.getAttribute && contentNode.getAttribute(name)) || '';
    return attr('data-os-title') || attr('data-title') || (contentNode && contentNode.dataset && (contentNode.dataset.osTitle || contentNode.dataset.title)) || label(win.app);
  }
  function windowChrome(win, contentNode, state) {
    const title = titleOf(win, contentNode);
    const focused = state.focusedWindowId === win.id;
    const expanded = win.mode === 'expanded';
    const minimised = win.mode === 'minimized';
    const el = h('section', `os-win${focused ? ' is-focused' : ''}${expanded ? ' is-expanded' : ''}${minimised ? ' is-minimised' : ''}`);
    const entry = { el, current: { ...win.bounds }, expanded };
    chromes.set(win.id, entry);
    el.dataset.app = win.app;
    el.dataset.winId = win.id;
    el.dataset.mode = win.mode;
    if (UNIFIED.has(win.app)) el.dataset.unified = '1';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'false');
    el.setAttribute('aria-label', title);
    el.style.zIndex = String(10 + Math.max(0, state.order.indexOf(win.id)));
    if (minimised) el.hidden = true;
    if (!seen.has(win.id)) { seen.add(win.id); el.classList.add('os-opening'); }
    place(el, entry.current, expanded);

    const bar = h('header', 'os-titlebar');
    bar.setAttribute('tabindex', '0');
    bar.setAttribute('aria-label', `${title} title bar. Arrow keys move the window, Shift plus arrow keys resize it.`);
    const light = (role, name, art, onClick) => {
      const btn = button('os-light', name);
      btn.dataset.role = role;
      btn.innerHTML = `<svg viewBox="0 0 8 8" fill="none" aria-hidden="true">${art}</svg>`;
      btn.addEventListener('pointerdown', event => event.stopPropagation());
      btn.addEventListener('click', event => { event.stopPropagation(); onClick(); });
      return btn;
    };
    const toggleExpand = () => emit({ kind: expanded ? 'restore' : 'expand', id: win.id });
    const lights = h('div', 'os-lights');
    lights.append(
      light('close', 'Close', LIGHTS.close, () => emit({ kind: 'close', id: win.id })),
      light('min', 'Minimise', LIGHTS.min, () => emit({ kind: 'minimize', id: win.id })),
      light('zoom', expanded ? 'Exit full size' : 'Full size', LIGHTS.zoom, toggleExpand),
    );
    bar.append(lights, h('span', 'os-title', title));
    bar.addEventListener('dblclick', event => { if (!(event.target && event.target.closest && event.target.closest('button'))) toggleExpand(); });

    const body = h('div', 'os-win-body');
    if (contentNode) body.append(contentNode);
    el.append(bar, body);
    if (!expanded && !minimised) {
      for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
        const handle = h('div', 'os-rz');
        handle.dataset.edge = edge;
        handle.setAttribute('aria-hidden', 'true');
        handle.addEventListener('pointerdown', event => beginDrag(event, handle, entry, win, focused, edge));
        el.append(handle);
      }
    }
    bar.addEventListener('pointerdown', event => { if (!expanded) beginDrag(event, bar, entry, win, focused, null); });
    bar.addEventListener('keydown', event => keyMove(event, entry, win, focused));
    el.addEventListener('click', event => {
      const t = event.target;
      if (!focused && !(t && t.closest && t.closest('button,a'))) emit({ kind: 'focus-window', id: win.id });
    });
    return el;
  }
  function commit(entry, win, focused, kind, rect) {
    entry.current = toLogical(rect);
    if (!focused) emit({ kind: 'focus-window', id: win.id });
    emit({ kind, id: win.id, bounds: { ...entry.current } });
  }
  function beginDrag(event, target, entry, win, focused, edge) {
    if (event.button !== undefined && event.button !== 0) return;
    if (event.preventDefault) event.preventDefault();
    const start = { x: event.clientX, y: event.clientY, rect: fromLogical(entry.current) };
    const area = work();
    let rect = { ...start.rect };
    let moved = false;
    if (target.setPointerCapture) target.setPointerCapture(event.pointerId);
    const move = ev => {
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      moved = true;
      if (!edge) {
        rect = { ...start.rect, x: clamp(start.rect.x + dx, area.x, area.x + area.w - start.rect.w), y: clamp(start.rect.y + dy, area.y, area.y + area.h - start.rect.h) };
      } else {
        let left = start.rect.x;
        let top = start.rect.y;
        let right = left + start.rect.w;
        let bottom = top + start.rect.h;
        if (edge.includes('w')) left = clamp(left + dx, area.x, right - MIN_PX.w);
        if (edge.includes('e')) right = clamp(right + dx, left + MIN_PX.w, area.x + area.w);
        if (edge.includes('n')) top = clamp(top + dy, area.y, bottom - MIN_PX.h);
        if (edge.includes('s')) bottom = clamp(bottom + dy, top + MIN_PX.h, area.y + area.h);
        rect = { x: left, y: top, w: right - left, h: bottom - top };
      }
      place(entry.el, toLogical(rect), false);
    };
    const release = ev => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', finish);
      target.removeEventListener('pointercancel', cancel);
      if (target.releasePointerCapture) target.releasePointerCapture(ev.pointerId);
    };
    const finish = ev => {
      release(ev);
      if (moved) commit(entry, win, focused, edge ? 'resize-window' : 'move-window', rect);
      else if (!focused && !edge) emit({ kind: 'focus-window', id: win.id });
    };
    const cancel = ev => {
      release(ev);
      place(entry.el, entry.current, false);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', finish);
    target.addEventListener('pointercancel', cancel);
  }
  function keyMove(event, entry, win, focused) {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!dir || entry.expanded || (event.target && event.target.tagName === 'BUTTON')) return;
    if (event.preventDefault) event.preventDefault();
    const b = entry.current;
    const area = work();
    const next = event.shiftKey
      ? { x: b.x, y: b.y, w: clamp(b.w + dir[0] * KEY_STEP, Math.ceil(MIN_PX.w * LOGICAL.w / area.w), LOGICAL.w - b.x), h: clamp(b.h + dir[1] * KEY_STEP, Math.ceil(MIN_PX.h * LOGICAL.h / area.h), LOGICAL.h - b.y) }
      : { x: clamp(b.x + dir[0] * KEY_STEP, 0, LOGICAL.w - b.w), y: clamp(b.y + dir[1] * KEY_STEP, 0, LOGICAL.h - b.h), w: b.w, h: b.h };
    entry.current = next;
    place(entry.el, next, false);
    if (!focused) emit({ kind: 'focus-window', id: win.id });
    emit({ kind: event.shiftKey ? 'resize-window' : 'move-window', id: win.id, bounds: { ...next } });
  }

  const skin = { id: 'mac', mount, renderLock, renderShell, windowChrome, toLogical, fromLogical, work, appIcon, windowLayer: null };
  NS.mac = skin;
})();
