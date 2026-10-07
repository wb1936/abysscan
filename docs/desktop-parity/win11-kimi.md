# win11.kimi.page (slug: win11-kimi)

Audited 2026-10-07 on the live site (read-only, headless Chromium 1243 via playwright-core, `kimi.com` analytics blocked) and on the local mirror. The bundle was beautified and read; the source-path hints it contains (`src/win/*.tsx`) are cited below.

## 1. Summary

A React 19 + Tailwind single-page Windows 11 clone with a convincing Fluent look: photo lock screen, boot spinner, centered taskbar, Start menu with power menu, search flyout, quick settings, widgets, calendar flyout, and 8 apps (Explorer, Edge, Store, Settings, Notepad, Calculator, Terminal, Photos). It switches between Japanese and English at runtime. Its weak points are a dark-only theme, a single wallpaper, no snap or shortcuts, windows that are destroyed on Sleep, and a state store that lives inside an unreadable bundle.

**Overall quality: 7.0 / 10**

| Category | Score | Why |
|---|---|---|
| Visual fidelity | 8.5 | Accurate acrylic, Fluent-style SVG icons, real photo wallpaper, correct spacing. Some Japanese strings leak into English mode. |
| Shell completeness | 7.0 | Boot, lock, Start, search flyout, quick settings, widgets, calendar, power menu, context menu. Missing wallpaper/theme switching, working notification list, show desktop, shortcuts. |
| App depth | 6.5 | 8 apps, none rich. Settings (11 pages), Terminal, Notepad menus, Photos viewer and Store flow are good for a demo; Explorer operations are cosmetic. |
| Window manager | 6.0 | Multi-instance, drag, corner resize, double-click maximize, taskbar toggle. No snap, no keyboard, windows can be dragged off-screen. |
| Performance | 7.5 | Fast (JS 351 KB, 114 KB over the wire, DCL about 1.3 s live) but 13.9 MB total because of PNG photos, loaded lazily. Boot screen is a fixed 2.6 s. |
| Embeddability | 5.5 | Works in a sandboxed iframe only with a storage shim and a CORS header; state is in a React context that unmounts on sleep. |

## 2. Tech stack

| Item | Value |
|---|---|
| Framework | React 19.2.3 (function components, hooks, Context), react-router 7.18.1 included (a `BrowserRouter` wrapper exists, but the UI is a state machine, not routes). Tailwind utility classes plus a few custom classes (`acrylic`, `taskbar-btn`, `win-open`, `flyout-up`). |
| Bundler | Vite (hashed `assets/index-BBwESIq-.js`, `assets/index-CpQc6V1i.css`), ES module with `crossorigin`. Minified; no source map (404). |
| Layout | Single-page: `index.html` (624 B), one JS bundle (351,662 B), one CSS file (90,313 B), 14 PNG photos. |
| Total bytes | 13,983,223 B of originals in 17 files (13,989,027 B on disk with `local.html` and `provenance.json`). 12,540,624 B are photos: `photos/lock.png` (397,902 B) and `photos/p1…p13_*.png` (12,142,722 B, loaded only by the Photos app). Transfer on first load: JS 113,931 B, CSS 17,428 B, lock.png. |
| External network | `https://www.kimi.com/sdk-seed.js` (Kimi analytics/watermark seed, `data-kimi-analytics="true"`; skipped). The Edge app frames `https://www.kimi.com`, `https://www.youtube.com/embed/bn0atstgavo`, `https://www.google.com/webhp?igu=1`, `https://ja.wikipedia.org` on demand. No fonts, no APIs. `favicon.ico` 404s. |
| localStorage | One key: `win11-lang` (`ja`/`en`), written by `setLang`; initial value from `navigator.language` (Japanese → `ja`, otherwise `en`). Read at 3 sites: `LockScreen`, `store.tsx`, `App`. |
| sessionStorage / IndexedDB / cookies | None. |
| Source layout (from `code-path` hints) | `main.tsx`, `App.tsx` (phase machine), `win/store.tsx` (window store), `win/WindowFrame.tsx`, `win/Taskbar.tsx`, `win/StartMenu.tsx`, `win/Desktop.tsx`, `win/LockScreen.tsx`, `win/BootScreen.tsx`, `win/apps.tsx`, `win/apps2.tsx`, `win/icons.tsx`. In the beautified bundle: store l.13067, Explorer data `Ju` l.14186, i18n table `Nh` l.11787, app phase `e2` l.16465. |

## 3. Shell feature table

| Feature | Present (Y/Partial/N) | Notes |
|---|---|---|
| Boot / splash | Y | Windows logo and 6-dot spinner for 2.6 s, then lock. Also after Restart. |
| Lock screen | Y | `photos/lock.png`, 8 rem clock, localized date, "Click or press any key to sign in", demo note, 0.55 s slide-up unlock. Reached after boot and from Start > Sleep. |
| Login | Partial | Any click or key signs in. No user picker, password or PIN. |
| Desktop icons | Y | 6: This PC, Recycle Bin, Microsoft Edge, File Explorer, Notepad, Terminal. Select highlight, double-click opens. This PC and Recycle Bin both open Explorer at Home. |
| Icon drag / arrange | N | Fixed column. |
| Desktop context menu | Partial | View, Sort by, Refresh, New, Display settings, Personalize, Show more options. Only Refresh (replays icon fade-in), Display settings and Personalize (open Settings) do anything. |
| Wallpaper + switching | Partial | One photo wallpaper (same `lock.png`) with a blue radial glow. Settings > Personalization > Background row is inert. No switching. |
| Dark / light | N | Dark only; the Themes row is inert. Accent colour works (8 swatches). |
| Taskbar | Y | Centered Start, search pill, Widgets, 6 pinned apps (Edge, Explorer, Store, Settings, Notepad, Terminal) plus running apps, active/running indicator, click = open / focus / minimize. No jump lists. |
| Start menu | Y | Search box, Pinned (8) with "All apps" toggle, Recommended (6), user chip, power button (Sleep, Shut down, Restart). |
| Menu bar | N | Not applicable to Windows. |
| System tray | Y | Hidden-icons popup (8 emoji, inert), quick-settings button (Wi-Fi/volume/battery icons), clock/date, notification bell. |
| Quick settings / control center | Y | 6 toggles (Wi-Fi, Bluetooth, Airplane, Night light, Battery saver, Focus), brightness and volume sliders, "82% (Charging)", Settings link. All local React state, no side effects, reset when closed. |
| Notification center | Partial | One static "welcome" notification inside the calendar flyout. No count badge, dismiss or API. No toasts. |
| Widgets | Partial | Slide-in panel: top news hero, Tokyo weather 24°, Nikkei, calendar/agenda. Static, hard-coded Japanese text even in English mode. |
| Search / spotlight | Y | Flyout with search box: apps, settings, documents, web entry; filter-as-you-type; click opens the app. Footer "Search provider: Bing" is decoration. |
| Clock / calendar flyout | Partial | Month grid with today highlighted. No month navigation; header "2026年10月" is always Japanese format. |
| Volume / Wi-Fi / battery | Partial | Icons and quick-settings controls; no real data (battery fixed 82%). |
| Window open / close / min / max | Y | Open/close animations, minimize to taskbar, maximize (height = viewport − 48 px). Title-bar double-click toggles maximize. |
| Drag | Y | Pointer-capture drag by title bar. Y clamped at ≥ 0; X unclamped (windows can leave the screen). |
| Resize | Partial | Only a 16 px bottom-right corner handle; minimum 320 × 220. |
| Snap layouts | N | Dragging to an edge does nothing. |
| Fullscreen | N | |
| Multiple desktops / task view | N | No Task View button. |
| Alt-tab / app switcher | N | |
| Keyboard shortcuts | N | Only "any key" on the lock screen and Up/Down history in Terminal. |
| Right-click in apps | N | Only the desktop context menu exists. |
| File drag-drop | N | |
| Multi-language | Y | Japanese and English table (`Nh`, 266 keys). Switch via Settings > Time & language > Language & region, or `setLang`. Some strings stay Japanese (see section 7). |
| Responsive / mobile | N | Fixed pixel windows; at 500 px wide the taskbar overlaps and clips. |
| Sounds | N | |
| Shutdown / restart / sleep | Y | Sleep → lock screen (all windows lost). Restart → "再起動しています" spinner 2.6 s → boot → lock. Shut down → spinner, then black "電源がオフです。クリックして起動" screen; click boots. |
| Show desktop | N | The sliver at the taskbar's right edge has a title only, no handler (verified: windows stay). |

## 4. App table

| App | Depth (stub/basic/functional/rich) | Notes |
|---|---|---|
| File Explorer | functional | Static folder tree (Home, Gallery, OneDrive, Desktop, Downloads, Documents, Pictures, This PC → C:, DVD), sidebar, breadcrumb, back/forward/up, Name/Date/Type/Size columns, selection, status bar. Double-click folder navigates; a file with `openWith` opens Notepad or Photos (without the file's content). New, Cut, Copy, Rename, Delete buttons do nothing (verified). Search box is inert. |
| Microsoft Edge | basic | Multiple tabs with history (back/forward/reload), address bar, 4 favorites. Only allow-listed embeddable URLs load in an iframe (Kimi, YouTube embed, Google `igu=1`, Wikipedia); anything else shows "This site can't be embedded". |
| Microsoft Store | basic | Hero, 6 recommended apps (Spotify, Discord, Netflix, VS Code, Zoom, Canva). Get → "Downloading… n%" → "✓ Installed" (about 3 s). Local state, resets on close. |
| Settings | functional | 11 pages: System, Bluetooth & devices, Network & internet, Personalization, Apps, Accounts, Time & language, Gaming, Accessibility, Privacy & security, Windows Update. Mostly static rows; live parts are accent colour (`--win-accent`) and the language picker. |
| Notepad | functional | Editable textarea, File (New, Save as), Edit (Undo, Cut, Copy, Select all, Time/Date), View (Zoom in/out/default); status bar Ln/Col, zoom, char count, UTF-8. Nothing is saved. |
| Calculator | functional | Standard keypad, history line (`12×3 =`), %, CE, C, ⌫, 1/x, x², √x, ±. |
| Terminal | functional | "Windows PowerShell" banner. Commands: help, ver, whoami, date, dir, echo, start `<app>`, cls. Unknown command prints the cmd.exe error. Up/Down history. |
| Photos | functional | 13-image collection grid with captions and dates (ja/en), full viewer with prev/next and "n / 13". |

## 5. Filesystem & state model

| Concern | Model | Location |
|---|---|---|
| App phase | `useState('boot')` in `App`: `boot` → `lock` → `desktop`, plus `powering` and `off`. The desktop (and the window store) is mounted only in `desktop`. | `src/App.tsx`, bundle `e2` l.16465 |
| Open windows | `wins`: array of `{ id, app, title, x, y, w, h, z, minimized, maximized, closing, prev? }` in a `useState` inside the context provider (`D0`). `id` comes from a module counter `Eh` (never reused), `z` from a ref counter, `activeId` separately. One app can have many windows. | `src/win/store.tsx`, bundle l.13067 |
| Context value | `{ wins, activeId, accent, setAccent, lang, setLang, openApp, closeWin, focusWin, minimizeWin, toggleMax, moveWin, resizeWin }`. | same |
| App ids | `explorer, edge, store, settings, notepad, calculator, terminal, photos` with default sizes in table `Th`. | l.12925 |
| Files / folders | Module constant `Ju`: tree of `Ae(name, icon, date, children)` folders and `Ge(name, icon, typeKey, date, size, openWith)` files. Names double as i18n keys (`Yl`). Path = array of names resolved by `L0(path)`. Read-only; no file contents. Explorer's own history, index and selection are component-local state. | l.14186–14253 |
| Settings | Accent colour and language in the context; every other control is component-local. | |
| Persistence | Only `win11-lang`. Window layout, accent, files and Store installs are lost on reload. Windows are lost on Sleep, Restart and Shut down. | |
| Wallpaper | Inline `style.backgroundImage = url('photos/lock.png')` on the desktop root and the lock root. | `Desktop.tsx:56`, `LockScreen.tsx:32` |

## 6. Programmatic control hooks for phase 2

The window store is a React context with no global. Reach it from an injected script through the fiber tree. Pitfall found in testing: start from `root[__reactContainer$…].stateNode.current` (the current HostRoot). The container key itself points at a fiber that can be a stale alternate and then returns outdated `wins`. The provider value object is replaced on every state change, so look it up on each call. The provider exists only while the phase is `desktop`.

```js
const w11 = () => {
  const root = document.getElementById('root');
  const key = Object.keys(root).find(k => k.startsWith('__reactContainer'));
  const stack = [root[key].stateNode.current], seen = new Set();
  while (stack.length) {
    const fiber = stack.pop();
    if (!fiber || seen.has(fiber)) continue;
    seen.add(fiber);
    const value = fiber.memoizedProps && fiber.memoizedProps.value;
    if (value && typeof value.openApp === 'function') return value;
    if (fiber.sibling) stack.push(fiber.sibling);
    if (fiber.child) stack.push(fiber.child);
  }
  return null;
};
```

| Goal | Hook | Difficulty |
|---|---|---|
| Open app X | `w11().openApp('notepad')`. Verified for `notepad`, `calculator`, `terminal`, `settings`, `store`, `photos`, `edge`, `explorer`. | Easy (fiber) |
| Open folder Y | No API: Explorer's location is local state, always starts at Home. Options: after `openApp('explorer')`, dispatch native `dblclick` on the matching row (find by text inside `[code-path^="src/win/apps"]`), or patch the bundle string `Ju = [` at serve time to inject synthetic folders and seed the initial path array `[["home"]]`. | Medium–hard |
| Focus / close / minimize / maximize | `focusWin(id)`, `closeWin(id)`, `minimizeWin(id)`, `toggleMax(id)`; read ids from `w11().wins`. Verified. | Easy |
| Move / resize | `moveWin(id, x, y)`, `resizeWin(id, w, h)`. Verified. | Easy |
| Observe windows | Poll `w11().wins` (or `MutationObserver` on the desktop root). Window frames have no data attributes; use `[code-path^="src/win/WindowFrame.tsx:51"]`. | Easy |
| Set wallpaper | `document.querySelector('[code-path^="src/win/Desktop.tsx:56"]').style.backgroundImage = "url('…')"`. Verified to survive re-renders. Lock screen: same on `[code-path^="src/win/LockScreen.tsx:32"]` when it is mounted. | Easy |
| Accent colour / language | `w11().setAccent('#e81123')` (CSS var `--win-accent`, applied in an effect so wait one tick), `w11().setLang('en')`. | Easy |
| Lock / sign-in / power | Phase lives in `App`'s `useState`. Find the function-component fiber (`tag === 0`) whose first hook's `memoizedState` is one of `boot|lock|desktop|powering|off` and call `fiber.memoizedState.queue.dispatch('lock')` or `'desktop'`. Verified both directions. UI route: click Start → `button[title="電源"]` → "Sleep". Note that locking unmounts the window store (windows are lost). | Medium |
| Show notification | None exists. Inject DOM into the calendar flyout (`Taskbar.tsx:259`) after it opens, or patch the `welcomeNotif` i18n entries. | Hard |
| Replace state with parent-owned state | Not possible without patching the bundle, because `wins` is private to the provider. A parent can mirror it by polling `w11().wins` and drive it through the hooks above; parent-to-shell updates are straightforward (calls), shell-to-parent are polled. | Medium (mirror) / hard (replace) |
| DOM selectors | 211 elements carry a `code-path="src/…tsx:line:col"` attribute, which gives stable selectors per component. Taskbar buttons have English `title` values (`Start`, `Search`, `Widgets`, `Hidden icons`, `Quick settings`, `Notifications`). | Easy |

## 7. Embedding risks

| Risk | Detail |
|---|---|
| Storage in `sandbox="allow-scripts"` | **Breaks.** `localStorage` is read inside React state initializers; in an opaque origin it throws `SecurityError` and React unmounts, leaving a blank page (verified). A memory-only storage shim before the bundle fixes it (`local.html`). |
| CORS for the module in a null-origin frame | **Breaks without a header.** `<script type="module" crossorigin>` and the `crossorigin` stylesheet are fetched with CORS from origin `null`, so the server must send `Access-Control-Allow-Origin: *` (verified: blocked without, works with). The comparison server must add the header for `previews/kimi-win11/assets/*`, or the bundle must be inlined. |
| Relative asset paths | Images use `photos/…` relative to the document URL. Keep `local.html` and `photos/` together, or add `<base>`. |
| CSP | Needs `script-src 'self'`, `style-src 'unsafe-inline'` (React inline styles), `img-src 'self' data:`. `connect-src 'none'` and `font-src` are not needed. Works with the mirror's `local.html` CSP. |
| External requests to block | `kimi.com/sdk-seed.js`. Edge app iframes to kimi.com, YouTube, Google and Wikipedia: block with `frame-src 'none'`; the allow-listed sites then show a blank frame. `/favicon.ico` 404. |
| Broken offline | Edge browsing only. Everything else renders offline. |
| State lost on Sleep/Restart/Shut down | The window provider unmounts with the desktop. Parent-owned state must be restored after unlock, or the Sleep/Restart/Shut down items must be hidden/remapped. |
| Localization leaks | Always Japanese even in English mode: window buttons' titles (最小化/最大化/閉じる), Start power button title (電源), the Start search "アプリ" group label, the widgets panel text, the calendar header (年/月) and the power-off screen. A training UI needs these patched in the served bundle. |
| Boot delay | 2.6 s boot spinner plus lock, every load. The dispatch hook can skip it. |
| Misc | `code-path` attributes expose source file paths in the DOM. The page has a "demo created to explore Kimi K3" caption on the lock screen. |

## 8. Licensing/provenance and mirror location

- **License: none verified.** No `LICENSE`, README, `package.json`, source map or repository link is published (404 on all). Lock screen caption says it is a Kimi K3 demo. Treat all code and images as all-rights-reserved; private local evaluation only, no redistribution. Provenance of the 14 PNG photos is unknown.
- Third-party marks: Windows logo, Edge, Store and Xbox imagery imitate Microsoft branding.
- Mirror: `desktop-comparison/previews/kimi-win11/` (19 files, 13,989,027 B): `original.html`, `assets/index-BBwESIq-.js`, `assets/index-CpQc6V1i.css`, `photos/lock.png`, `photos/p1_beach.png … p13_windmill.png` (17 originals, SHA-256 in `provenance.json`), plus derived `local.html` (analytics script removed, restrictive CSP, memory storage shim) and `provenance.json` (URL, bytes, SHA-256, fetch date 2026-10-07T09:41:22Z). All 22 hashes re-verified after download.
- Fetch script: `desktop-comparison/download-kimi-windows.mjs`; adapter: `desktop-comparison/adapt-kimi-windows.mjs`. The first fetch missed the `photos/` references because of a too-narrow pattern; the pattern was fixed and both mirrors regenerated.
- Offline check: loaded `http://127.0.0.1:4300/kimi-win11/local.html` with every non-loopback request aborted (0 blocked requests), top-level and inside `<iframe sandbox="allow-scripts">` (with `Access-Control-Allow-Origin: *` on the static server); unlocked and opened Explorer by double-click. Screenshot: `screens/win11-kimi-local-offline-sandboxed.png`.
- Screenshots: `screens/win11-kimi-03-desktop.png`, `-04-start.png`, `-12-explorer.png`, `-13-all-open.png`, `-16-settings-personalization.png`, `-local-offline-sandboxed.png`.

## 9. Head-to-head: win11.kimi.page vs windows11.kimi.page

| Dimension | win11-kimi | windows11-kimi |
|---|---|---|
| Overall | 7.0 | 6.0 |
| Visual fidelity | 8.5, Fluent-style SVG icons, photo wallpaper, accurate acrylic | 7.0, emoji icons, gradient wallpapers |
| Shell | Quick settings, search flyout, hidden-icons tray, widgets, photo lock screen, ja/en, accent colors. No light theme, no wallpaper switching, no show desktop, no task view | Task view, show-desktop, notifications+calendar with navigation, lock/power, 5 wallpapers, light+dark, real brightness/night overlays |
| Apps | 8, deeper (Store, Photos with 13 images, PowerShell-style terminal, menu-driven notepad, 11-page Settings) | 8, shallow, but notepad saves and Edge/terminal work |
| Window manager | Multi-instance, corner resize, double-click maximize | Single instance, no resize, drag-to-top maximize |
| State exposure | React Context in an anonymous bundle, reachable through the fiber tree only | Plain globals (`openApp`, `state`, `closeWindow`) |
| Source | Minified bundle, no source or source map | Readable, editable, 958-line script |
| Size | 13.98 MB (12.5 MB are photos) | 99 KB |

**Recommendation for the final Windows desktop: use windows11-kimi as the code base and port win11-kimi's features and visuals into it.**

1. The brief needs one parent-owned state that both OS shells render. windows11-kimi exposes windows, preferences and power as plain functions and a `Map`, and the readable source can be edited so the parent drives `state.windows`. win11-kimi keeps windows in a React context that is unmounted on sleep (verified: Sleep then unlock leaves zero windows), so it cannot hold shared state without fiber hacks and phase-dispatch tricks.
2. We can edit source we have. win11-kimi ships only a minified bundle, so features cannot be added or removed cleanly (for example synthetic folders, a notification list, English-only strings).
3. Both pages have no verified license. A ~1,000-line vanilla shell is realistic to reimplement as project-owned code; a 350 KB React bundle is not.
4. What windows11-kimi lacks is what win11-kimi (or Win11React/daedalOS) provides: quick settings, a search flyout, window resize, multi-instance windows, a Store/Photos/Terminal, real icons and a photo wallpaper. Those are UI features to port, not architecture.

If time is short and visuals matter most, embed win11-kimi as a renderer using the hooks in section 6 and accept two limits: windows are lost on Sleep, and state is mirrored by polling rather than owned.
