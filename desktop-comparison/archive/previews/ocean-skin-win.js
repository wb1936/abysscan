/*
 * Ocean skin: Windows 11 (window.OceanSkins.win). Plain script, no network, no external assets.
 * Contract: .planning/ocean-scenes/CONTRACT-V2.md ("Skin responsibilities"); hook docs: .planning/ocean-scenes/SKIN-HOOKS.md.
 *
 * API: mount(root, ctx), renderLock(state), renderShell(state), windowChrome(win, contentNode, state),
 *      toLogical(pxRect), fromLogical(bounds), work() -> {x,y,w,h} px work area (viewport minus the 48px taskbar),
 *      windowLayer (element created by mount; append windowChrome() results there), appIcon(app, sizePx).
 * ctx: { intent(intent), profile, reducedMotion, notification(n) -> {app,title,body,icon} }
 *      (describeNotification(n, state) -> {appLabel,title,body} is also accepted). The work area is owned by the skin (work()); ctx.work is not read.
 * Intents emitted (exact kinds/args): show-sign-in, sign-in, open-app{app}, focus-window{id}, move-window{id,bounds},
 *      resize-window{id,bounds}, minimize{id}, restore{id}, expand{id}, close{id}, choose{choiceId:'notification.open'},
 *      toggle-centre, dismiss-notification{id}. Bounds are logical 1000x600 integers. Drag/resize commit on pointer-up;
 *      arrow keys on the focused titlebar move (Shift: resize) in 20-unit steps.
 * Titles: a content node may carry data-title or data-os-title; otherwise the app label is used.
 *
 * CSS hooks for OS-neutral content (all scoped under .os-skin-win; light and dark via prefers-color-scheme or root[data-theme]):
 *   Layout   .os-split (sidebar + content grid)  .os-content  .os-page (white web page area)  .os-status (status bar)
 *   Bars     .os-toolbar (Explorer command bar / Edge toolbar)  .os-toolbar-group  .os-toolbar-spacer  .os-nav-btn (back/forward/up)
 *            .os-address (path box)  .os-address-url (pill URL box)  .os-tabstrip  .os-tab (.is-active)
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
  const BAR_H = 48;
  const MIN_PX = { w: 320, h: 200 };
  const KEY_STEP = 20;
  const STYLE_ID = 'ocean-skin-win-style';
  const APPS = {
    mail: 'Mail', browser: 'Microsoft Edge', files: 'File Explorer', mfa: 'Authenticator',
    updates: 'Windows Update', debrief: 'Training debrief', 'notification-centre': 'Notifications',
  };
  const PINNED = ['files', 'browser', 'mail'];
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
    node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${markup}</svg>`;
    node.setAttribute('aria-hidden', 'true');
    return node;
  };
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

  // ---- inline-SVG artwork (constant markup only; scene text always goes through textContent) ----
  const GLYPH = {
    wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r=".8" fill="currentColor"/>',
    volume: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    battery: '<rect x="3" y="8" width="16" height="8" rx="2"/><path d="M21 11v2"/><rect x="5" y="10" width="9" height="4" rx=".6" fill="currentColor" stroke="none"/>',
    chevronUp: '<path d="M6 14l6-6 6 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    power: '<path d="M12 3v8"/><path d="M7 6.5a8 8 0 1 0 10 0"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    person: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
    access: '<circle cx="12" cy="5" r="1.6"/><path d="M5 9h14M12 9v6M9 21l3-6 3 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const CAPTION = {
    min: '<path d="M0 5.5h10"/>',
    max: '<rect x=".5" y=".5" width="9" height="9" rx="1.5"/>',
    restore: '<path d="M2.5 2.5V1.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1"/><rect x=".5" y="2.5" width="7" height="7" rx="1"/>',
    close: '<path d="M.5.5l9 9M9.5.5l-9 9"/>',
  };
  const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="9" height="9" rx="1" fill="#2b88e8"/><rect x="12.5" y="2.5" width="9" height="9" rx="1" fill="#2b88e8"/><rect x="2.5" y="12.5" width="9" height="9" rx="1" fill="#2b88e8"/><rect x="12.5" y="12.5" width="9" height="9" rx="1" fill="#2b88e8"/></svg>';
  const APP_ART = {
    files: '<defs><linearGradient id="osw-f1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd86b"/><stop offset="1" stop-color="#f1a22c"/></linearGradient><linearGradient id="osw-f2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeaa3"/><stop offset="1" stop-color="#fdc83f"/></linearGradient></defs><path d="M5 13a3 3 0 0 1 3-3h10.5l4 4H40a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="url(#osw-f1)"/><path d="M5 20a3 3 0 0 1 3-3h32a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="url(#osw-f2)"/><path d="M5 35h38v2a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#2d82e6"/>',
    browser: '<defs><linearGradient id="osw-e1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3ee0a6"/><stop offset=".55" stop-color="#1a93dc"/><stop offset="1" stop-color="#1160c8"/></linearGradient></defs><path d="M24 5C13.5 5 5 13.5 5 24s8.5 19 19 19c6.5 0 12-3 15.5-8-4.5 2.5-9.5 3-13.5.8-4.6-2.6-6.2-8-3.8-12 1.6-2.6 4.6-4.1 8-3.6 3.8.5 6.5 3.5 7 6.8.2 1.3-.2 2.4-1 3 2.3-.6 3.8-2.8 3.8-5.4C39.5 10.5 32.5 5 24 5z" fill="url(#osw-e1)"/>',
    mail: '<defs><linearGradient id="osw-m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35a1f4"/><stop offset="1" stop-color="#0f6cbd"/></linearGradient></defs><rect x="4" y="10" width="40" height="29" rx="4" fill="url(#osw-m1)"/><path d="M6 14l18 14 18-14" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>',
    mfa: '<path d="M24 5l15 5v11c0 10-6 17-15 21-9-4-15-11-15-21V10z" fill="#2f9e5b"/><path d="M16.5 24l5.5 5.5 10-11.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    updates: '<circle cx="24" cy="24" r="19" fill="#2b7de0"/><path d="M33 20a10 10 0 0 0-17.5-3.5M15 12v5h5M15 28a10 10 0 0 0 17.5 3.5M33 36v-5h-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    debrief: '<circle cx="24" cy="24" r="19" fill="#127c91"/><path d="M24 22v11" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="24" cy="15.5" r="2.2" fill="#fff"/>',
    'notification-centre': '<path d="M12 33V22a12 12 0 0 1 24 0v11l3.5 4.5h-31z" fill="#6c7a89"/><path d="M20 40a4 4 0 0 0 8 0z" fill="#6c7a89"/>',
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
  const LIGHT = '--os-text:#1a1a1a;--os-text2:#5d5d5d;--os-surface:#ffffff;--os-layer:#f9f9f9;--os-mica:#f3f3f3;--os-mica2:#eef1f7;--os-stroke:rgba(0,0,0,.09);--os-stroke2:rgba(0,0,0,.2);--os-hover:rgba(0,0,0,.05);--os-press:rgba(0,0,0,.08);--os-select:rgba(0,0,0,.06);--os-btn:#fbfbfb;--os-btn-hover:#f6f6f6;--os-accent:#005fb8;--os-accent-hover:#1a6fc2;--os-on-accent:#fff;--os-card:#fdfdfd;--os-shell:rgba(243,243,243,.92);--os-flyout:rgba(249,249,249,.94);--os-warn:#fff4ce;--os-warn-line:#e6d28a;--os-bad:#fde7e9;--os-bad-line:#f1b4b8;--os-good:#dff6dd;--os-good-line:#a9d9a5;--os-info:#f3f3f3;--os-shadow:0 8px 32px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.14);--os-shadow-idle:0 4px 16px rgba(0,0,0,.16),0 0 0 1px rgba(0,0,0,.12);color-scheme:light;';
  const DARK = '--os-text:#f5f5f5;--os-text2:#c5c5c5;--os-surface:#1f1f1f;--os-layer:#272727;--os-mica:#202020;--os-mica2:#262a33;--os-stroke:rgba(255,255,255,.08);--os-stroke2:rgba(255,255,255,.2);--os-hover:rgba(255,255,255,.06);--os-press:rgba(255,255,255,.09);--os-select:rgba(255,255,255,.08);--os-btn:#2d2d2d;--os-btn-hover:#323232;--os-accent:#4cc2ff;--os-accent-hover:#6bcdff;--os-on-accent:#00131f;--os-card:#2b2b2b;--os-shell:rgba(32,32,32,.9);--os-flyout:rgba(40,40,40,.94);--os-warn:#433519;--os-warn-line:#6b5420;--os-bad:#442726;--os-bad-line:#7a3a38;--os-good:#393d1b;--os-good-line:#566a2a;--os-info:#2b2b2b;--os-shadow:0 8px 32px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.12);--os-shadow-idle:0 4px 16px rgba(0,0,0,.4),0 0 0 1px rgba(255,255,255,.08);color-scheme:dark;';
  const depthRules = Object.entries(DEPTH_TINT)
    .map(([id, [accent, tint]]) => `.os-skin-win[data-depth="${id}"]{--os-depth:${accent};--os-depth-tint:${tint}}`).join('');

  const CSS = `
.os-skin-win{${LIGHT}--os-font:"Segoe UI Variable Text","Segoe UI","Selawik",system-ui,sans-serif;--os-depth:#005fb8;--os-depth-tint:rgba(0,95,184,.08);font:400 13px/1.45 var(--os-font);color:var(--os-text)}
@media(prefers-color-scheme:dark){.os-skin-win:not([data-theme="light"]){${DARK}}}
.os-skin-win[data-theme="dark"]{${DARK}}
${depthRules}
.os-skin-win *,.os-skin-win *::before,.os-skin-win *::after{box-sizing:border-box}
.os-skin-win [hidden]{display:none!important}
:where(.os-skin-win) button{font:inherit;color:inherit}
.os-skin-win :focus-visible{outline:2px solid var(--os-depth);outline-offset:2px}
.os-skin-win .os-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.os-skin-win .os-appicon{display:inline-block;flex:0 0 auto}
.os-skin-win .os-appicon svg{display:block;width:100%;height:100%}
.os-skin-win .os-ic{display:inline-grid;place-items:center;width:16px;height:16px;flex:0 0 auto}
.os-skin-win .os-ic svg{width:100%;height:100%}
.os-tint{position:absolute;inset:0;pointer-events:none;z-index:0;background:radial-gradient(130% 90% at 50% 105%,var(--os-depth-tint),transparent 70%),linear-gradient(180deg,transparent 55%,var(--os-depth-tint))}
.os-windows{position:absolute;inset:0;pointer-events:none}
.os-windows>*{pointer-events:auto}

/* windows */
.os-win{position:absolute;display:flex;flex-direction:column;overflow:hidden;background:var(--os-surface);color:var(--os-text);border-radius:8px;box-shadow:var(--os-shadow-idle);font:400 13px/1.45 var(--os-font);pointer-events:auto}
.os-win.is-focused{box-shadow:var(--os-shadow)}
.os-win.is-expanded{border-radius:0;box-shadow:none}
.os-win.is-minimised{display:none}
.os-win.os-opening{animation:os-win-open .2s cubic-bezier(.1,.9,.2,1)}
@keyframes os-win-open{from{opacity:0;transform:scale(.96) translateY(8px)}to{opacity:1;transform:none}}
.os-titlebar{flex:0 0 auto;height:32px;display:flex;align-items:stretch;background:linear-gradient(90deg,var(--os-mica2),var(--os-mica) 45%,var(--os-mica2));user-select:none;touch-action:none;cursor:default;color:var(--os-text2)}
.os-win.is-focused .os-titlebar{color:var(--os-text)}
.os-titlebar .os-appicon{align-self:center;margin:0 8px 0 10px}
.os-title{flex:1;min-width:0;align-self:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.os-caption{display:flex;flex:0 0 auto}
.os-cap{width:46px;height:32px;display:grid;place-items:center;border:0;padding:0;background:transparent;color:inherit;cursor:default}
.os-cap svg{width:10px;height:10px;stroke:currentColor;fill:none;stroke-width:1}
.os-cap:hover{background:var(--os-hover)}
.os-cap:active{background:var(--os-press)}
.os-cap[data-role="close"]:hover{background:#c42b1c;color:#fff}
.os-cap[data-role="close"]:active{background:#b02a1d;color:#fff}
.os-win:not(.is-expanded) .os-cap[data-role="close"]{border-top-right-radius:7px}
.os-win-body{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--os-surface);border-top:1px solid var(--os-stroke);overflow:hidden}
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
.os-skin-win .os-split{display:grid;grid-template-columns:var(--os-sidebar-w,168px) minmax(0,1fr);min-height:0}
.os-skin-win .os-content{min-width:0;min-height:0;overflow:auto}
.os-skin-win .os-page{${LIGHT}background:#fff;color:#1a1a1a;overflow:auto}
.os-skin-win .os-status{padding:4px 12px;border-top:1px solid var(--os-stroke);font-size:12px;color:var(--os-text2);background:var(--os-surface)}
.os-skin-win .os-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px 8px;background:var(--os-surface);border-bottom:1px solid var(--os-stroke)}
.os-skin-win .os-toolbar-group{display:flex;align-items:center;gap:2px}
.os-skin-win .os-toolbar-group+.os-toolbar-group{margin-left:6px;padding-left:8px;border-left:1px solid var(--os-stroke)}
.os-skin-win .os-toolbar-spacer{flex:1}
.os-skin-win .os-toolbar .os-btn{border-color:transparent;background:transparent;box-shadow:none;padding:5px 10px}
.os-skin-win .os-toolbar .os-btn:hover{background:var(--os-hover)}
.os-skin-win .os-toolbar .os-btn-primary{background:var(--os-accent);color:var(--os-on-accent)}
.os-skin-win .os-nav-btn{display:inline-grid;place-items:center;width:32px;height:30px;border:0;border-radius:4px;background:transparent;color:var(--os-text);cursor:default}
.os-skin-win .os-nav-btn:hover{background:var(--os-hover)}
.os-skin-win .os-nav-btn:disabled{opacity:.4}
.os-skin-win .os-address{flex:1;min-width:120px;display:flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid var(--os-stroke);border-bottom-color:var(--os-stroke2);border-radius:4px;background:var(--os-layer);color:var(--os-text);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.os-skin-win .os-address-url{border-radius:999px;border-color:transparent;background:var(--os-mica);padding:5px 14px}
.os-skin-win .os-tabstrip{display:flex;align-items:flex-end;gap:2px;padding:6px 8px 0;background:linear-gradient(90deg,var(--os-mica2),var(--os-mica))}
.os-skin-win .os-tab{display:flex;align-items:center;gap:8px;max-width:240px;padding:6px 12px;border:0;border-radius:8px 8px 0 0;background:transparent;color:var(--os-text2);font-size:12px;cursor:default}
.os-skin-win .os-tab.is-active{background:var(--os-surface);color:var(--os-text);box-shadow:0 -1px 0 var(--os-stroke)}
.os-skin-win .os-sidebar{display:flex;flex-direction:column;gap:2px;padding:8px 6px;background:var(--os-layer);border-right:1px solid var(--os-stroke);overflow:auto}
.os-skin-win .os-sidebar-title{padding:8px 10px 4px;font-size:11.5px;font-weight:600;color:var(--os-text2)}
.os-skin-win .os-sidebar-item{position:relative;display:flex;align-items:center;gap:8px;min-height:32px;padding:4px 10px;border:0;border-radius:4px;background:transparent;color:var(--os-text);font-size:13px;text-align:left;cursor:default}
.os-skin-win .os-sidebar-item:hover{background:var(--os-hover)}
.os-skin-win .os-sidebar-item.is-active{background:var(--os-select)}
.os-skin-win .os-sidebar-item.is-active::before{content:"";position:absolute;left:0;top:8px;bottom:8px;width:3px;border-radius:3px;background:var(--os-accent)}
.os-skin-win .os-list{display:flex;flex-direction:column;overflow:auto}
.os-skin-win .os-row{display:grid;grid-template-columns:minmax(0,2.2fr) 1.2fr 1.2fr .8fr;gap:8px;align-items:center;min-height:32px;padding:4px 12px;margin:0 6px;border:0;border-radius:4px;background:transparent;color:var(--os-text);font-size:12.5px;text-align:left;width:calc(100% - 12px);cursor:default}
.os-skin-win .os-row:hover{background:var(--os-hover)}
.os-skin-win .os-row.is-selected,.os-skin-win .os-row[aria-selected="true"]{background:color-mix(in srgb,var(--os-accent) 14%,transparent)}
.os-skin-win .os-row-head{min-height:28px;color:var(--os-text2);font-size:12px;border-bottom:1px solid var(--os-stroke);border-radius:0;pointer-events:none}
.os-skin-win .os-cell-muted{color:var(--os-text2)}

/* hooks: buttons and surfaces */
.os-skin-win .os-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 14px;border:1px solid var(--os-stroke);border-bottom-color:var(--os-stroke2);border-radius:4px;background:var(--os-btn);color:var(--os-text);font:400 13px/1.4 var(--os-font);cursor:default}
.os-skin-win .os-btn:hover{background:var(--os-btn-hover)}
.os-skin-win .os-btn:active{background:var(--os-press);color:var(--os-text2)}
.os-skin-win .os-btn:disabled{opacity:.5}
.os-skin-win .os-btn-primary{background:var(--os-accent);border-color:var(--os-accent);border-bottom-color:rgba(0,0,0,.25);color:var(--os-on-accent)}
.os-skin-win .os-btn-primary:hover{background:var(--os-accent-hover)}
.os-skin-win .os-btn-primary:active{filter:brightness(.92);color:var(--os-on-accent)}
.os-skin-win .os-btn-danger{background:#c42b1c;border-color:#c42b1c;color:#fff}
.os-skin-win .os-btn-danger:hover{background:#d13a2b}
.os-skin-win .os-btn-quiet{background:transparent;border-color:transparent}
.os-skin-win .os-btn-quiet:hover{background:var(--os-hover)}
.os-skin-win .os-link{display:inline;padding:0;border:0;background:none;color:var(--os-accent);text-decoration:underline;font:inherit;cursor:pointer}
.os-skin-win .os-card{padding:16px 18px;border:1px solid var(--os-stroke);border-radius:8px;background:var(--os-card);box-shadow:0 2px 4px rgba(0,0,0,.05)}
.os-skin-win .os-card-title{margin:0 0 6px;font-size:16px;font-weight:600}
.os-skin-win .os-field{display:flex;align-items:center;gap:8px;min-height:32px;padding:5px 10px;border:1px solid var(--os-stroke);border-bottom:1px solid var(--os-stroke2);border-radius:4px;background:var(--os-layer);color:var(--os-text)}
.os-skin-win .os-dots{letter-spacing:3px;font-size:16px;line-height:1}
.os-skin-win .os-avatar{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--os-accent);color:var(--os-on-accent);font-weight:600}
.os-skin-win .os-badge{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--os-select);font-size:11.5px}
.os-skin-win .os-progress{height:4px;border-radius:99px;background:var(--os-select);overflow:hidden}
.os-skin-win .os-progress>i{display:block;height:100%;width:0;background:var(--os-accent);border-radius:99px}
.os-skin-win .os-muted{color:var(--os-text2)}
.os-skin-win .os-warning,.os-skin-win .os-danger,.os-skin-win .os-success,.os-skin-win .os-info{padding:9px 12px;border:1px solid;border-radius:4px;color:var(--os-text)}
.os-skin-win .os-warning{background:var(--os-warn);border-color:var(--os-warn-line)}
.os-skin-win .os-danger{background:var(--os-bad);border-color:var(--os-bad-line)}
.os-skin-win .os-success{background:var(--os-good);border-color:var(--os-good-line)}
.os-skin-win .os-info{background:var(--os-info);border-color:var(--os-stroke)}

/* taskbar */
.os-shell{position:absolute;inset:0;pointer-events:none;z-index:2000}
.os-taskbar{position:absolute;left:0;right:0;bottom:0;height:${BAR_H}px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:0 8px;background:var(--os-shell);backdrop-filter:blur(28px) saturate(1.5);border-top:1px solid var(--os-stroke);pointer-events:auto;user-select:none}
.os-tb-center{display:flex;align-items:center;gap:4px}
.os-tb-btn{position:relative;display:grid;place-items:center;width:44px;height:40px;border:0;border-radius:4px;background:transparent;color:var(--os-text);cursor:default}
.os-tb-btn:hover{background:var(--os-hover)}
.os-tb-btn:active{background:var(--os-press)}
.os-tb-btn:active .os-appicon{transform:scale(.88)}
.os-tb-btn .os-appicon,.os-tb-btn .os-logo{transition:transform .12s ease}
.os-tb-btn .os-logo{display:block;width:22px;height:22px}
.os-tb-btn .os-logo svg{display:block;width:100%;height:100%}
.os-tb-btn[aria-expanded="true"]{background:var(--os-select)}
.os-tb-ind{position:absolute;left:50%;bottom:2px;width:6px;height:3px;margin-left:-3px;border-radius:3px;background:var(--os-text2);transition:width .15s ease,margin .15s ease,background .15s ease}
.os-tb-btn.is-active .os-tb-ind{width:16px;margin-left:-8px;background:var(--os-accent)}
.os-tb-btn.is-min .os-tb-ind{opacity:.55}
.os-tb-btn:not(.is-running) .os-tb-ind{display:none}
.os-tb-search{display:flex;align-items:center;gap:8px;width:168px;height:32px;margin:0 4px;padding:0 12px;border:1px solid var(--os-stroke);border-bottom-color:var(--os-stroke2);border-radius:999px;background:var(--os-btn);color:var(--os-text2);font-size:12.5px}
.os-tb-search .os-ic{width:14px;height:14px}
.os-tb-right{justify-self:end;display:flex;align-items:center;gap:2px}
.os-tb-tray{display:flex;align-items:center;gap:10px;height:40px;padding:0 10px;color:var(--os-text)}
.os-tb-tray .os-ic{width:16px;height:16px}
.os-tb-btn.os-tb-clock{display:flex;flex-direction:column;align-items:flex-end;justify-content:center;width:auto;min-width:76px;padding:0 10px;font-size:12px;line-height:1.25;text-align:right}
.os-tb-clock b{font-weight:400}
.os-badge-dot{position:absolute;top:5px;right:5px;min-width:14px;height:14px;padding:0 3px;border-radius:7px;background:var(--os-accent);color:var(--os-on-accent);font-size:10px;line-height:14px;text-align:center}

/* flyouts, toast and notification centre */
.os-overlay{position:absolute;inset:0;pointer-events:none;z-index:2100}
.os-scrim{position:absolute;inset:0 0 ${BAR_H}px 0;pointer-events:auto}
.os-flyout{position:absolute;pointer-events:auto;background:var(--os-flyout);backdrop-filter:blur(40px) saturate(1.6);border:1px solid var(--os-stroke2);border-radius:8px;box-shadow:0 16px 48px rgba(0,0,0,.3);color:var(--os-text);animation:os-fly-up .2s cubic-bezier(.1,.9,.2,1)}
@keyframes os-fly-up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.os-start{left:max(12px,calc(50% - 280px));bottom:${BAR_H + 12}px;width:min(560px,calc(100% - 24px));padding:20px 24px 0;overflow:hidden}
.os-start-search{display:flex;align-items:center;gap:8px;height:36px;padding:0 14px;border:1px solid var(--os-stroke);border-bottom-color:var(--os-stroke2);border-radius:999px;background:var(--os-btn);color:var(--os-text2);font-size:13px}
.os-start h2{margin:20px 0 10px;font-size:13px;font-weight:600}
.os-start-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;min-height:92px}
.os-start-app{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px;border:0;border-radius:4px;background:transparent;font-size:12px;cursor:default}
.os-start-app:hover{background:var(--os-hover)}
.os-start-foot{display:flex;align-items:center;gap:10px;margin:22px -24px 0;padding:0 24px;height:60px;background:var(--os-hover);border-top:1px solid var(--os-stroke)}
.os-start-foot .os-tb-btn{margin-left:auto;width:40px;height:40px}
.os-toast-host{position:absolute;right:12px;bottom:${BAR_H + 12}px;width:min(364px,calc(100% - 24px));display:flex;flex-direction:column;gap:8px;pointer-events:none}
.os-toast{pointer-events:auto;padding:12px 14px 14px;border:1px solid var(--os-stroke2);border-radius:8px;background:var(--os-flyout);backdrop-filter:blur(40px) saturate(1.6);box-shadow:0 8px 28px rgba(0,0,0,.28);color:var(--os-text)}
.os-toast-host .os-toast{animation:os-toast-in .38s cubic-bezier(.1,.9,.2,1)}
@keyframes os-toast-in{from{opacity:0;transform:translateX(110%)}to{opacity:1;transform:none}}
.os-toast-head{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;color:var(--os-text2)}
.os-toast-head span:nth-child(2){flex:1}
.os-toast-x{display:grid;place-items:center;width:26px;height:26px;border:0;border-radius:4px;background:transparent;color:inherit;cursor:default}
.os-toast-x:hover{background:var(--os-hover)}
.os-toast-x .os-ic{width:12px;height:12px}
.os-toast strong{display:block;font-size:14px;font-weight:600}
.os-toast p{margin:2px 0 0;color:var(--os-text2);font-size:13px}
.os-toast-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.os-centre{right:12px;bottom:${BAR_H + 12}px;width:min(380px,calc(100% - 24px));max-height:min(70%,560px);display:flex;flex-direction:column;padding:16px}
.os-centre-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.os-centre-head h2{margin:0;font-size:15px;font-weight:600}
.os-centre-list{display:flex;flex-direction:column;gap:8px;overflow:auto}
.os-centre-list .os-toast{background:var(--os-card);box-shadow:none;backdrop-filter:none}
.os-centre-empty{padding:28px 0;text-align:center;color:var(--os-text2)}

/* lock and sign-in */
.os-lock{position:absolute;inset:0;z-index:3000;overflow:hidden;color:#fff;font-family:var(--os-font);user-select:none;cursor:default;pointer-events:auto}
.os-lock:focus-visible{outline-offset:-4px}
.os-lock-bg{position:absolute;inset:-4%;background:radial-gradient(60% 70% at 28% 38%,#4aa0ff 0,transparent 62%),radial-gradient(55% 60% at 78% 68%,#8a63f2 0,transparent 62%),radial-gradient(60% 40% at 50% 105%,#0a2a7a 0,transparent 70%),linear-gradient(135deg,#071d55,#0d47ad 52%,#1f78e8)}
.os-lock[data-mode="sign-in"] .os-lock-bg{filter:blur(26px) brightness(.78)}
.os-lock-clock{position:absolute;left:0;right:0;top:11%;text-align:center;text-shadow:0 2px 24px rgba(0,0,0,.25)}
.os-lock-time{font:300 clamp(72px,14vw,150px)/1 var(--os-font);letter-spacing:-.02em}
.os-lock-date{margin-top:8px;font:400 clamp(18px,2.4vw,28px)/1.3 var(--os-font)}
.os-lock-hint{position:absolute;left:0;right:0;bottom:15%;text-align:center;font-size:15px;animation:os-hint 2.4s ease-in-out infinite alternate}
@keyframes os-hint{from{opacity:.55}to{opacity:1}}
.os-lock-tray{position:absolute;right:28px;bottom:24px;display:flex;gap:18px}
.os-lock-tray .os-ic{width:20px;height:20px}
.os-signin{position:absolute;left:50%;top:50%;transform:translate(-50%,-52%);width:min(340px,calc(100% - 32px));display:flex;flex-direction:column;align-items:center;text-align:center}
.os-signin-avatar{display:grid;place-items:center;width:clamp(120px,22vh,192px);height:clamp(120px,22vh,192px);border-radius:50%;background:linear-gradient(160deg,#9fb4d6,#5c7aa8);box-shadow:0 8px 32px rgba(0,0,0,.35);color:#fff}
.os-signin-avatar svg{width:56%;height:56%;stroke-width:1.1}
.os-signin-name{margin:18px 0;font:400 28px/1.2 var(--os-font)}
.os-signin-field{display:flex;align-items:center;width:100%;height:40px;padding:0 4px 0 12px;border:1px solid rgba(255,255,255,.35);border-bottom:2px solid #6cc0ff;border-radius:6px;background:rgba(255,255,255,.88);color:#1a1a1a}
.os-signin-dots{flex:1;display:flex;gap:7px;align-items:center}
.os-signin-dots i{display:block;width:8px;height:8px;border-radius:50%;background:#1a1a1a}
.os-signin-go{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:4px;background:#0067c0;color:#fff;cursor:pointer}
.os-signin-go:hover{background:#1a79cc}
.os-signin-go .os-ic{width:16px;height:16px}
.os-signin-note{margin:14px 0 0;font-size:12.5px;opacity:.9}

@media(max-width:900px){.os-tb-search{display:none}.os-start-grid{grid-template-columns:repeat(3,1fr)}}
@media(prefers-reduced-motion:reduce){.os-skin-win *{animation:none!important;transition:none!important}}
.os-skin-win.os-rm *{animation:none!important;transition:none!important}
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
  let startOpen = false;

  const emit = intent => { if (ctx && typeof ctx.intent === 'function') ctx.intent(intent); };
  const label = app => APPS[app] || 'App';
  const pad = n => String(n).padStart(2, '0');
  const timeText = (now, withMeridiem) => {
    const hours = now.getHours();
    const hour12 = hours % 12 || 12;
    return withMeridiem ? `${hour12}:${pad(now.getMinutes())} ${hours < 12 ? 'AM' : 'PM'}` : `${hour12}:${pad(now.getMinutes())}`;
  };
  const dateShort = now => `${now.getMonth() + 1}/${now.getDate()}/${now.getFullYear()}`;
  const dateLong = now => `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;
  const register = (set, node, format) => { node.textContent = format(new Date()); set.add({ node, format }); };
  function tickClocks() {
    const now = new Date();
    for (const set of [clocks, lockClocks]) for (const entry of set) entry.node.textContent = entry.format(now);
  }

  // ---- work area and logical mapping ----
  const viewport = () => ({ w: (root && root.clientWidth) || window.innerWidth || 1280, h: (root && root.clientHeight) || window.innerHeight || 720 });
  function work() {
    const v = viewport();
    return { x: 0, y: 0, w: v.w, h: Math.max(1, v.h - BAR_H) };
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
    root.classList.add('os-root', 'os-skin-win');
    root.dataset.skin = 'win';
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
      if (event.key !== 'Escape') return;
      if (startOpen) setStart(false);
      else if (lastState && lastState.centreOpen) emit({ kind: 'toggle-centre' });
    });
    window.addEventListener('resize', relayoutWindows);
    setInterval(tickClocks, 15000);
  }

  // ---- lock and sign-in ----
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
    const tray = h('div', 'os-lock-tray');
    for (const name of ['wifi', 'access', 'power']) tray.append(svg(GLYPH[name], 'os-ic'));
    lock.append(h('div', 'os-lock-bg'));
    if (mode === 'locked') {
      lock.setAttribute('role', 'button');
      lock.setAttribute('tabindex', '0');
      lock.setAttribute('aria-label', 'Locked. Click or press Enter to sign in');
      const clock = h('div', 'os-lock-clock');
      const time = h('div', 'os-lock-time');
      const date = h('div', 'os-lock-date');
      register(lockClocks, time, now => timeText(now, false));
      register(lockClocks, date, dateLong);
      clock.append(time, date);
      lock.append(clock, h('div', 'os-lock-hint', 'Click or press Enter to sign in'), tray);
      if (lock.focus) lock.focus({ preventScroll: true });
      return;
    }
    const box = h('div', 'os-signin');
    const dots = h('div', 'os-signin-dots');
    dots.setAttribute('role', 'img');
    dots.setAttribute('aria-label', 'Password, filled in for this demo');
    for (let i = 0; i < 10; i += 1) dots.append(h('i'));
    const go = button('os-signin-go', 'Sign in');
    go.append(svg(GLYPH.arrow, 'os-ic'));
    go.addEventListener('click', () => emit({ kind: 'sign-in' }));
    const field = h('div', 'os-signin-field');
    field.append(dots, go);
    box.append(svg(GLYPH.person, 'os-signin-avatar'), h('h1', 'os-signin-name', 'Training User'), field,
      h('p', 'os-signin-note', 'Demo account. The password is filled in for you; nothing is typed or stored.'));
    lock.append(box, tray);
    if (go.focus) go.focus({ preventScroll: true });
  }

  // ---- shell (taskbar, start, toast, notification centre) ----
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
  function appGroups(state) {
    const apps = [...PINNED];
    for (const win of state.windows) if (!apps.includes(win.app)) apps.push(win.app);
    return apps.map(app => {
      const wins = state.windows.filter(win => win.app === app);
      const ranked = [...wins].sort((a, b) => state.order.indexOf(b.id) - state.order.indexOf(a.id));
      const visible = ranked.find(win => win.mode !== 'minimized');
      return { app, target: visible || ranked[0] || null, running: wins.length > 0, minimised: wins.length > 0 && !visible, active: !!visible && visible.id === state.focusedWindowId };
    });
  }
  function activate(group) {
    const target = group.target;
    if (!target) { if (PINNED.includes(group.app)) emit({ kind: 'open-app', app: group.app }); return; }
    if (target.mode === 'minimized') emit({ kind: 'restore', id: target.id });
    else if (group.active) emit({ kind: 'minimize', id: target.id });
    else emit({ kind: 'focus-window', id: target.id });
  }
  function setStart(open) {
    startOpen = open;
    if (lastState) renderShell(lastState);
    const target = keys.get(open ? 'start-first' : 'start-btn');
    if (target && target.focus) target.focus({ preventScroll: true });
  }
  function drawTaskbar(bar, state) {
    const startBtn = remember('start-btn', button('os-tb-btn', 'Start'));
    startBtn.title = 'Start';
    startBtn.setAttribute('aria-expanded', startOpen ? 'true' : 'false');
    const logo = h('span', 'os-logo');
    logo.innerHTML = LOGO;
    startBtn.append(logo);
    startBtn.addEventListener('click', () => setStart(!startOpen));
    const search = h('div', 'os-tb-search');
    search.setAttribute('aria-hidden', 'true');
    search.append(svg(GLYPH.search, 'os-ic'), h('span', '', 'Search'));
    const center = h('div', 'os-tb-center');
    center.append(startBtn, search);
    for (const group of appGroups(state)) {
      const name = label(group.app);
      const state2 = `${group.running ? ' is-running' : ''}${group.active ? ' is-active' : ''}${group.minimised ? ' is-min' : ''}`;
      const btn = remember(`app-${group.app}`, button(`os-tb-btn${state2}`, group.minimised ? `${name}, minimised` : group.running ? name : `${name}, pinned`));
      btn.title = name;
      if (group.active) btn.setAttribute('aria-pressed', 'true');
      btn.append(appIcon(group.app, 24), h('span', 'os-tb-ind'));
      btn.addEventListener('click', () => activate(group));
      center.append(btn);
    }
    const count = state.notifications.length;
    const tray = h('div', 'os-tb-tray');
    tray.setAttribute('aria-hidden', 'true');
    for (const name of ['chevronUp', 'wifi', 'volume', 'battery']) tray.append(svg(GLYPH[name], 'os-ic'));
    const clockBtn = remember('clock', button('os-tb-btn os-tb-clock', `${count ? `${count} notification${count === 1 ? '' : 's'}. ` : ''}Notification centre`));
    clockBtn.setAttribute('aria-expanded', state.centreOpen ? 'true' : 'false');
    const time = h('b');
    const date = h('b');
    register(clocks, time, now => timeText(now, true));
    register(clocks, date, dateShort);
    clockBtn.append(time, date);
    clockBtn.addEventListener('click', () => emit({ kind: 'toggle-centre' }));
    const bell = remember('bell', button('os-tb-btn', 'Notification centre'));
    bell.setAttribute('aria-expanded', state.centreOpen ? 'true' : 'false');
    bell.append(svg(GLYPH.bell, 'os-ic'));
    if (count) bell.append(h('span', 'os-badge-dot', count));
    bell.addEventListener('click', () => emit({ kind: 'toggle-centre' }));
    const right = h('div', 'os-tb-right');
    right.append(tray, clockBtn, bell);
    bar.append(h('div'), center, right);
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
    const close = remember(`${keyPrefix}-x-${notification.id}`, button('os-toast-x', `Dismiss notification from ${info.appLabel}`));
    close.append(svg(GLYPH.close, 'os-ic'));
    close.addEventListener('click', event => { event.stopPropagation(); emit({ kind: 'dismiss-notification', id: notification.id }); });
    const head = h('div', 'os-toast-head');
    head.append(appIcon(info.app, 16), h('span', '', info.appLabel), close);
    card.append(head, h('strong', '', info.title));
    if (info.body) card.append(h('p', '', info.body));
    const open = remember(`${keyPrefix}-o-${notification.id}`, button('os-btn os-btn-primary', '', 'Open'));
    open.addEventListener('click', event => { event.stopPropagation(); emit({ kind: 'choose', choiceId: 'notification.open' }); });
    const dismiss = remember(`${keyPrefix}-d-${notification.id}`, button('os-btn', '', 'Dismiss'));
    dismiss.addEventListener('click', event => { event.stopPropagation(); emit({ kind: 'dismiss-notification', id: notification.id }); });
    const actions = h('div', 'os-toast-actions');
    actions.append(open, dismiss);
    card.append(actions);
    card.addEventListener('click', event => {
      if (!(event.target && event.target.closest && event.target.closest('button'))) emit({ kind: 'choose', choiceId: 'notification.open' });
    });
    return card;
  }
  function drawPopups(box, state) {
    if (startOpen || state.centreOpen) {
      const scrim = h('div', 'os-scrim');
      scrim.addEventListener('click', () => { if (startOpen) setStart(false); else emit({ kind: 'toggle-centre' }); });
      box.append(scrim);
    }
    if (startOpen) {
      const menu = h('div', 'os-flyout os-start');
      menu.setAttribute('role', 'dialog');
      menu.setAttribute('aria-label', 'Start');
      const search = h('div', 'os-start-search');
      search.setAttribute('aria-hidden', 'true');
      search.append(svg(GLYPH.search, 'os-ic'), h('span', '', 'Search for apps, settings, and documents'));
      const grid = h('div', 'os-start-grid');
      PINNED.forEach((app, index) => {
        const tile = remember(index === 0 ? 'start-first' : `start-${app}`, button('os-start-app', label(app)));
        tile.append(appIcon(app, 30), h('span', '', label(app)));
        tile.addEventListener('click', () => { startOpen = false; emit({ kind: 'open-app', app }); if (lastState) renderShell(lastState); });
        grid.append(tile);
      });
      const avatar = h('span', 'os-avatar', 'T');
      avatar.setAttribute('aria-hidden', 'true');
      const power = h('span', 'os-tb-btn');
      power.setAttribute('aria-hidden', 'true');
      power.append(svg(GLYPH.power, 'os-ic'));
      const foot = h('div', 'os-start-foot');
      foot.append(avatar, h('span', '', 'Training User'), power);
      menu.append(search, h('h2', '', 'Pinned'), grid, foot);
      box.append(menu);
    }
    if (state.centreOpen) {
      const panel = h('div', 'os-flyout os-centre');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Notification centre');
      const head = h('div', 'os-centre-head');
      head.append(h('h2', '', 'Notifications'));
      if (state.notifications.length) {
        const clear = remember('centre-clear', button('os-btn os-btn-quiet', '', 'Clear all'));
        clear.addEventListener('click', () => { for (const n of state.notifications) emit({ kind: 'dismiss-notification', id: n.id }); });
        head.append(clear);
      }
      const list = h('div', 'os-centre-list');
      if (state.notifications.length) for (const n of [...state.notifications].reverse()) list.append(toastCard(n, state, 'centre'));
      else list.append(h('div', 'os-centre-empty', 'No new notifications'));
      panel.append(head, list);
      box.append(panel);
    }
  }
  function renderShell(state) {
    lastState = state;
    const desktop = state.auth === 'desktop';
    layers.shell.hidden = layers.overlay.hidden = layers.windows.hidden = !desktop;
    if (!desktop) { startOpen = false; return; }
    const latest = state.notifications[state.notifications.length - 1] || null;
    const notes = state.notifications.map(n => `${n.id}:${n.appId}:${n.stepId}`).join('|');
    const barSig = JSON.stringify([startOpen, state.centreOpen, notes, state.focusedWindowId, state.order, state.windows.map(w => [w.id, w.app, w.mode])]);
    if (sigs.bar !== barSig) {
      sigs.bar = barSig;
      clocks.clear();
      rebuild(layers.shell, shell => {
        const bar = h('nav', 'os-taskbar');
        bar.setAttribute('aria-label', 'Taskbar');
        drawTaskbar(bar, state);
        shell.append(bar);
      });
    }
    const toastSig = JSON.stringify([state.centreOpen, latest]);
    if (sigs.toast !== toastSig) {
      sigs.toast = toastSig;
      rebuild(layers.toastHost, host => { if (latest && !state.centreOpen) host.append(toastCard(latest, state, 'toast')); });
    }
    const popSig = JSON.stringify([startOpen, state.centreOpen, notes]);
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
    const control = (role, name, art, onClick) => {
      const btn = button('os-cap', name);
      btn.dataset.role = role;
      btn.innerHTML = `<svg viewBox="0 0 10 10" aria-hidden="true">${art}</svg>`;
      btn.addEventListener('pointerdown', event => event.stopPropagation());
      btn.addEventListener('click', event => { event.stopPropagation(); onClick(); });
      return btn;
    };
    const toggleExpand = () => emit({ kind: expanded ? 'restore' : 'expand', id: win.id });
    const caption = h('div', 'os-caption');
    caption.append(
      control('min', 'Minimise', CAPTION.min, () => emit({ kind: 'minimize', id: win.id })),
      control('max', expanded ? 'Restore down' : 'Maximise', expanded ? CAPTION.restore : CAPTION.max, toggleExpand),
      control('close', 'Close', CAPTION.close, () => emit({ kind: 'close', id: win.id })),
    );
    bar.append(appIcon(win.app, 16), h('span', 'os-title', title), caption);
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

  const skin = { id: 'win', mount, renderLock, renderShell, windowChrome, toLogical, fromLogical, work, appIcon, windowLayer: null };
  NS.win = skin;
})();
