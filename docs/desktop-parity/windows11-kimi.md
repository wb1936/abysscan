# windows11.kimi.page (slug: windows11-kimi)

Audited 2026-10-07 on the live site (read-only, headless Chromium 1243 via playwright-core, `kimi.com` analytics blocked) and on the local mirror.

## 1. Summary

A small hand-written Windows 11 clone in plain HTML, CSS and JavaScript, Chinese (zh-CN) only. It has a good-looking Start menu, taskbar, widgets panel, calendar and notification flyout, task view, lock/shutdown overlays and five switchable CSS wallpapers, plus 8 light apps. It has no resize, snap, quick settings, keyboard shortcuts or i18n. The whole thing is 99 KB: a 958-line readable `script.js` with top-level globals, so it is the easiest page of the four to drive or rewrite.

**Overall quality: 6.0 / 10**

| Category | Score | Why |
|---|---|---|
| Visual fidelity | 7.0 | Convincing Win11 acrylic, rounded windows, Segoe-like look. Emoji icons and gradient-only wallpapers cost points. |
| Shell completeness | 6.5 | Start, search, widgets, calendar+notifications, task view, show desktop, lock, power. Missing quick settings, tray handlers, snap, shortcuts. |
| App depth | 4.5 | 8 apps. Terminal, notepad, calculator and settings work; explorer and Edge are basic; recycle bin is a stub. |
| Window manager | 4.5 | Drag, min, max, drag-to-top maximize, z-order, one window per app. No resize, no snap, no alt-tab. |
| Performance | 9.0 | 345 DOM nodes, 2 MB heap, ready in about 0.4 s from local disk. |
| Embeddability | 8.5 | Plain globals (`openApp`, `state`, `closeWindow`) callable from an injected script. Only needs a storage shim. |

## 2. Tech stack

| Item | Value |
|---|---|
| Framework | None. Vanilla DOM, one `<script src="script.js">`, `"use strict"`. |
| Bundler | None. Source is served as written (not minified). |
| Layout | Multi-file: `index.html` (8,632 B), `style.css` (40,834 B), `script.js` (49,117 B). |
| Total bytes | 98,583 B of originals (109,297 B on disk with `local.html` + `provenance.json`). |
| Assets | No images, fonts or audio. Icons are emoji, inline SVG and CSS shapes. Wallpapers are CSS gradients. |
| External network | Only `https://www.kimi.com/sdk-seed.js` (Kimi analytics/watermark seed, `data-kimi-analytics="true"`). Skipped in the mirror. The Edge app loads arbitrary third-party URLs in an `<iframe>` on demand. |
| localStorage keys | `w11_theme` (`light`/`dark`), `w11_wp` (`bloom`/`sunset`/`forest`/`mono`/`dawn`), `w11_bright` (40–100), `w11_night` (`0`/`1`), `w11_notepad` (saved text). |
| sessionStorage / IndexedDB / cookies | None used. |
| Source layout | `script.js` sections: app registry `APPS` (l.9), `state` (l.30), boot, clock, desktop icons, panels, taskbar, start, power, widgets, calendar and notifications, context menu, window manager (`openApp`, `focusWindow`, `minimizeWindow`, `restoreWindow`, `closeWindow`, `toggleMaximize`, `makeDraggable`), then one `buildX` function per app. |

## 3. Shell feature table

| Feature | Present (Y/Partial/N) | Notes |
|---|---|---|
| Boot / splash | Y | `#boot-screen` logo + 5-dot spinner, removed after 1.6 s + 0.8 s fade. Runs on every page load. |
| Lock screen | Y | `#lock-screen` with big clock and date. Not shown at startup; opened by Start > Power > Lock. Click anywhere to unlock (0.6 s slide). |
| Login | N | No account choice, password or PIN. Static user "Kimi". |
| Desktop icons | Y | 6 icons (此电脑, 回收站, Edge, 记事本, 计算器, 终端). Click selects, double-click opens. |
| Icon drag / arrange | N | Fixed column; no drag. |
| Desktop context menu | Partial | 刷新 (re-render icons + toast), 个性化, 显示设置, 关于此电脑 act. 粘贴 and 粘贴快捷方式 are disabled. No New/View/Sort. |
| Wallpaper + switching | Y | 5 CSS-gradient wallpapers chosen in Settings > 个性化, saved in `w11_wp`. No image wallpapers. |
| Dark / light | Y | Light/dark cards in Settings, saved in `w11_theme`. |
| Taskbar | Y | Centered Start, search, task view, 6 pinned apps, running/focused/minimized indicators, click toggles minimize. Weather button at left. No right-click jump lists. |
| Start menu | Y | Search box, 8 pinned apps, 6 recommended fake files (click shows toast "cannot open in demo"), user chip, power button. "所有应用" and "更多" buttons are inert. |
| Menu bar | N | Not applicable to Windows. |
| System tray | Partial | Real battery level via `navigator.getBattery`, clock, bell. Chevron, Wi-Fi and volume buttons have no handler. |
| Quick settings / control center | N | No panel. Brightness and night light exist only inside Settings > 系统. |
| Notification center | Partial | Shares the calendar flyout. One welcome notification, "全部清除", unread badge, plus transient toasts (`showToast`). No per-notification dismiss, no API for new items. |
| Widgets | Partial | Slide-in panel: weather, to-do, news, stocks, tip. Static content, items are not interactive. |
| Search / spotlight | Partial | Search box inside Start filters pinned apps only; Enter opens the first hit. Search button opens Start and focuses it. No files, settings or web results. |
| Clock / calendar flyout | Y | Month grid with prev/next/today. |
| Volume / Wi-Fi / battery | Partial | Battery is real; the others are decorative icons. |
| Window open / close / min / max | Y | Open, close, minimize and restore animations; maximize button and title-bar double-click. One window per app. |
| Drag | Y | Pointer-capture drag; dragging a maximized window restores it under the cursor; drag to top edge maximizes. Left/right not clamped. |
| Resize | N | `resize: none`, no handles. |
| Snap layouts | N | Dragging to the left edge does nothing (verified). |
| Fullscreen | N | |
| Multiple desktops / task view | Partial | Task view is a list of open windows (click focuses/restores). No virtual desktops. "Show desktop" sliver minimizes and restores all. |
| Alt-tab / app switcher | N | |
| Keyboard shortcuts | N | Only Enter in Start search and Enter in terminal. No Win, Alt-Tab, Esc handlers. |
| Right-click in apps | N | Context handler returns early over windows. |
| File drag-drop | N | No drag or drop handlers. |
| Multi-language | N | zh-CN only, strings hard-coded. |
| Responsive / mobile | N | No `@media` rules. At 500 px the taskbar clips; windows keep pixel sizes. |
| Sounds | N | |
| Shutdown / restart / sleep | Partial | Lock; Restart (overlay 1.8 s then `location.reload()`); Shut down (overlay 2.2 s, then a "重新开机" button reloads). No sleep. |

## 4. App table

| App | Depth (stub/basic/functional/rich) | Notes |
|---|---|---|
| 此电脑 (This PC) | basic | Explorer window at 此电脑 with two drives (usage bars). |
| 回收站 (Recycle Bin) | stub | Always empty; "清空回收站" only shows a toast. |
| Microsoft Edge | basic | Single tab, "WebEdge" start page, four tiles, address bar and search (Bing). Loads real URLs in an iframe; many sites refuse framing. Back/forward are not implemented; reload and home work. |
| 文件资源管理器 (Explorer) | basic | Static in-code tree `FS`, sidebar, breadcrumbs, back/forward/up, filter box, double-click folders. Files and drives only toast "cannot open (demo)". Apps on the Desktop folder open. No create, rename, delete, copy. |
| 记事本 (Notepad) | functional | Real textarea, cursor line/column and char count, New, Save (to `w11_notepad`), sample text. No open dialog. |
| 计算器 (Calculator) | functional | Keypad with history line, %, ±, backspace. Uses `Function()` on a regex-validated string. |
| 终端 (Terminal) | functional | Commands: help, dir, cls, echo, ver, date, time, whoami, ipconfig, systeminfo, start `<app>`, exit. No history or tab complete. |
| 设置 (Settings) | functional | 4 pages: 系统 (working brightness slider and night light, toggles), 个性化 (theme + 5 wallpapers), 账户 (static), 关于 (static). |

## 5. Filesystem & state model

| Concern | Model | Location |
|---|---|---|
| Open windows | `state.windows`: `Map<appId, {app, el, minimized, maximized, prevRect, setPage}>`. One window per app id. | `script.js` l.30 (`state`), l.367–500 (window manager) |
| Window z-order | `state.z` counter written to `el.style.zIndex`; `.focused` class on one window. | `focusWindow` |
| Geometry | Inline `left/top/width/height` on the window element, cascade offset `state.cascade`. | `openApp` |
| App registry | `APPS` const (name, icon, default size, `pinned`, `build`). `DESKTOP_ICONS` and `TASKBAR_PINNED` arrays. | l.9–29 |
| Files / folders | Static `FS` const keyed by folder name, items `{name, icon, type: folder|file|app|drive}`. Names are not unique paths ("桌面" exists in two places). Never mutated; no content. | l.503, `buildExplorer` l.564 |
| Settings | `state.theme/wallpaper/brightness/night` written to localStorage and applied by `applyPrefs()` (body classes, overlay opacity). | `applyPrefs` |
| Notifications | `state.notifCount`; the single notification is hard-coded in `renderNotifs()`. | `renderNotifs` l.311 |
| Persistence | Preferences and notepad text only. Window layout, files and the session do not persist (reload clears all windows). | |

## 6. Programmatic control hooks for phase 2

Everything is a classic-script global, so an injected `<script>` in the same document can call it directly. `const state` is a global lexical binding: reachable by bare name `state` in injected code, but not as `window.state`. Verified by `page.evaluate` against the live site.

| Goal | Hook | Difficulty |
|---|---|---|
| Open app X | `openApp('notepad')`; settings page: `openApp('settings', { page: 'personal' })` (pages: `system`, `personal`, `account`, `about`). Ids: `thispc recycle edge explorer notepad calc terminal settings`. | Easy |
| Open folder Y | `openApp('explorer')` then no public API. Either patch `buildExplorer(w, startLoc)` (second parameter is the start location, e.g. `buildExplorer(w, "文档")`) by registering an app entry `APPS.docs = { ...APPS.explorer, build: w => buildExplorer(w, '文档') }`, or extend `FS` with synthetic folders and open it the same way. | Easy–medium |
| Focus / minimize / restore / close | `focusWindow(state.windows.get('calc').el)`, `minimizeWindow('calc')`, `restoreWindow('calc')`, `closeWindow('calc')`, `toggleMaximize('calc')`. | Easy |
| List windows for state sync | `[...state.windows].map(([id, w]) => ({ id, minimized: w.minimized, maximized: w.maximized, rect: w.el.getBoundingClientRect() }))`. Observe changes by wrapping the five window functions or with a MutationObserver on `#windows-layer`. | Easy |
| Set wallpaper / theme | `state.wallpaper = 'sunset'; state.theme = 'dark'; applyPrefs()`. For a custom wallpaper, set a style on `#desktop` or add a CSS class `wp-<name>` in an injected stylesheet. | Easy |
| Lock | `lockScreen()`. Unlock: `document.querySelector('#lock-screen').click()`. | Easy |
| Show notification | Toast: `showToast('text')`. Notification list: overwrite `renderNotifs` or append `.notif-item` HTML inside `#notif-list` and set `state.notifCount`. | Easy |
| Sign-in | No login screen exists; use the lock screen as the visual and gate it from the parent. | n/a |
| Power | Click `#power-btn` then `[data-power=lock|restart|shutdown]`, or call `powerAction(text, after, delay)`. Restart reloads the page, so the parent must restore state afterwards. | Easy |
| Replace its state with parent-owned state | Wrap the window functions so the parent is the source of truth and the shell only renders (replace `state.windows` writes). Because the code is 958 readable lines this is practical to do by editing source rather than monkey-patching. | Medium |

## 7. Embedding risks

| Risk | Detail |
|---|---|
| Storage in `sandbox="allow-scripts"` | **Breaks.** `script.js` reads `localStorage` while building `state`; in an opaque origin the access throws `SecurityError` and the entire script stops (the page shows static HTML only). Verified. A memory-only `localStorage` shim injected before `script.js` fixes it (done in `local.html`). Settings and notepad then reset on reload. |
| CSP | One inline event handler, `onclick="this.classList.toggle('on')"` (script.js l.929, Settings > 账户 switch), so a strict CSP needs `script-src 'unsafe-inline'` or that attribute removed. The mirror's `local.html` uses `default-src 'none'` with self/inline script and style; works. |
| External requests to block | `https://www.kimi.com/sdk-seed.js` (analytics). Edge app iframes: block with `frame-src 'none'` (done in `local.html`); the Edge app then shows blank pages. `connect-src` is not needed. |
| Broken offline | Edge browsing only. Everything else works with no network. |
| Same-origin module loading | Not applicable (no ES modules), so no CORS header is needed in a null-origin frame. |
| Misc | `navigator.getBattery` is silently unavailable in some contexts; handled by fallback to 100%. Window drag uses `setPointerCapture`, fine in iframes. Restart and shutdown call `location.reload()`. |

## 8. Licensing/provenance and mirror location

- **License: none verified.** No `LICENSE`, README, `package.json`, source map or repository link is published (404 on all). Footer text in Settings > 关于 says it is a front-end demo unrelated to Microsoft. Treat all code as all-rights-reserved; private local evaluation only, no redistribution.
- Third-party marks: Windows logo and Edge orb drawn in CSS/SVG imitate Microsoft branding.
- Mirror: `desktop-comparison/previews/kimi-windows11/` (5 files, 109,297 B): `original.html`, `style.css`, `script.js` (originals, SHA-256 in `provenance.json`), `local.html` (derived: analytics script removed, restrictive CSP, memory storage shim), `provenance.json` (URL, bytes, SHA-256, fetch date 2026-10-07T09:41:22Z).
- Fetch script: `desktop-comparison/download-kimi-windows.mjs`; adapter: `desktop-comparison/adapt-kimi-windows.mjs`.
- Offline check: loaded `http://127.0.0.1:4300/kimi-windows11/local.html` with every non-loopback request aborted (0 blocked requests), both top-level and inside `<iframe sandbox="allow-scripts">`; opened an Explorer window by double-click. Screenshot: `screens/windows11-kimi-local-offline-sandboxed.png`.
- Screenshots: `screens/windows11-kimi-03-start.png`, `-05-dark.png`, `-06-all-open.png`, `-08-widgets.png`, `-10-context.png`, `-local-offline-sandboxed.png`.

## 9. Head-to-head: windows11.kimi.page vs win11.kimi.page

| Dimension | windows11-kimi | win11-kimi |
|---|---|---|
| Overall | 6.0 | 7.0 |
| Visual fidelity | 7.0, emoji icons, gradient wallpapers | 8.5, Fluent-style SVG icons, photo wallpaper, accurate acrylic |
| Shell | Task view, show-desktop, notifications+calendar, lock/power, 5 wallpapers, light+dark | Quick settings, search flyout, hidden-icons tray, widgets, lock with photo, ja/en, accent colors; no light theme, no wallpaper switching |
| Apps | 8, shallow | 8, deeper (Store, Photos with 13 images, PowerShell-style terminal, menu-driven notepad, 11-page Settings) |
| Window manager | Single instance, no resize | Multi-instance, corner resize, double-click maximize |
| State exposure | Plain globals | React Context behind an anonymous bundle; reachable only through the fiber tree |
| Source | Readable, editable, 958-line script | Minified bundle, no source or source map |
| Size | 99 KB | 13.98 MB (13.0 MB are photos) |

**Recommendation for the final Windows desktop: use windows11-kimi as the code base and port win11-kimi's features and visuals into it.**

1. The brief needs one parent-owned state that both OS shells render. windows11-kimi exposes windows, prefs and power as plain functions and a `Map`, and the readable source can be edited so the parent drives `state.windows`. win11-kimi keeps its windows in a React context that is unmounted on sleep (verified: Start > Sleep > unlock returns with zero windows), so it cannot hold shared state without fiber hacks and a hidden always-mounted iframe.
2. We can edit source we have. win11-kimi ships only a minified bundle, so features cannot be added or removed cleanly.
3. Both pages have no verified license. A ~1,000-line vanilla shell is realistic to reimplement as project-owned code; a 350 KB React bundle is not.
4. What windows11-kimi lacks is what win11-kimi (or Win11React/daedalOS) provides: quick settings, a search flyout, window resize, multi-instance windows, a Store/Photos/Terminal, real icons and a photo wallpaper. Those are UI features to port, not architecture.

If time is short and visuals matter most, embed win11-kimi as a renderer using the fiber hooks in `win11-kimi.md` section 6, accepting the state-loss-on-sleep limitation.
