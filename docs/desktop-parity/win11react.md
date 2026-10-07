# Win11React — reference Windows desktop (slug `win11react`)

Inspected 2026-10-07. Evidence tags: **[S]** read from the GitHub source (`blueedgetechno/win11React`, `master`), **[L]** seen in the live-site screenshots in `docs/desktop-parity/screens/win11react-live-*.png` and `win11react-mirror-windows.png` (taken by an earlier pass, reused), **[V]** verified by me with headless Chromium 1243 (playwright-core) against the local mirror, served read-only with all non-loopback requests aborted. Nothing in the mirror was modified. No forms were submitted and no external service was contacted.

## 1. Summary

A faithful-looking Windows 11 shell in React 18 + Redux: boot screen, lock screen with one-click sign-in, centred taskbar, Start menu (pinned/recommended/all apps/alphabet index), search pane, widgets pane, quick-settings pane, calendar flyout, desktop and taskbar right-click menus, six snap layouts on the maximise button, and 14 apps with real windows. It is the **look** reference for Windows; it is **not** a feature-parity reference for `macos27-kimi`. Roughly 28 of its 49 launcher entries are icons with no action, there is no notification system, no Task View, no Alt+Tab and no keyboard shortcuts at all, and its virtual file tree is nearly empty (no files, only folders). The one thing it does better than the Kimi mac clone is cleanliness of the state model: every shell service is a plain Redux reducer driven by `{type, payload}` actions, and the whole store is reachable from outside **without any bundle patch** [V].

**Overall quality: 6.4 / 10** (as a parity reference against `macos27-kimi` at 8.2)

| Category | Rating | Why |
|---|---|---|
| Visual fidelity | 8.0 | Convincing Win11 geometry: Mica-style taskbar, rounded flyouts, centre/left taskbar alignment, 18 wallpapers in 6 themes, light/dark, Fluent icon set, per-app title bars with snap grid [L][S]. Older Win10-era assets (Cortana, Skype, Yammer) leak in. |
| Shell completeness | 5.8 | Boot, lock, taskbar, Start, Search pane, Widgets, Quick settings, calendar flyout, desktop/taskbar context menus, battery. Missing: notification centre/toasts, Task View, virtual desktops, Alt+Tab, Win-key shortcuts, tray flyouts for Wi-Fi/volume, taskbar overflow, desktop icon dragging, user switching. |
| App depth | 5.0 | 14 apps with their own window components (~4.4k lines): Explorer, Settings, Edge-style browser, Store, Spotify, Terminal (CMD emulator), Calculator, Notepad, Task Manager, Whiteboard, Camera, Discord, Get Started, About. No Mail, Messages, Calendar, Notes, Photos or Clock windows: those icons are dead or open `mailto:`/external links. |
| Window manager | 6.3 | Drag, 8-direction resize (min 320 px), minimise, maximise, close, z-order, snap-layout flyout (6 layouts) [S][L]. Window geometry lives in DOM styles, not in the store, and there is no edge-drag snap, no window-switcher and no multi-window-per-app. |
| Performance | 7.5 | Estimated, not profiled: 2.19 MB JS (single bundle, no splitting), 91 KB CSS, no `backdrop-filter` blur on windows (a few on panes). 1440×900 idle runs without console errors [V]. |
| Embeddability | 8.0 | Already embedded in `sandbox="allow-scripts"` through `ocean-bridge.js` [S]; memory-only storage shim and strict CSP already in `local.html`; 0 external requests were attempted in my 10 s run [V]; Redux store reachable through the React fiber tree [V]. Needs a CSP-safe replacement for the iframe-based Edge/Spotify/Discord apps (they are `frame-src 'none'`-blocked, which is fine). |

## 2. Tech stack

| Item | Finding |
|---|---|
| Framework | React 18.3.1, `react-redux` 8.1, Redux 4.2 (`createStore` + `combineReducers`, no Toolkit, no thunk/saga), `react-error-boundary` (BSOD-style fallback page), `react-i18next` 11 (14 locales: en da de es fr hi hu ja ko nl ru tr zh si), Tailwind 3.4 utility classes plus SCSS per component, Font Awesome icons, `react-player`, `@win11react/react-canvas-draw` (Whiteboard). [S] |
| Unused/extra deps | `firebase`, `firebaseui`, `@sentry/react`, `@tauri-apps/api`, `@widgetbot/react-embed` (Discord widget), `axios` (weather/news/Spotify search fetches). None is needed for the shell. [S] |
| Bundler | Vite 3.2.10 + `@vitejs/plugin-react` 2.0 + `vite-plugin-pwa` (PWA/service worker removed in the mirror). Hashed `assets/index.<hash>.js/.css`, one bundle, no source map. [S] |
| Source layout | `src/reducers/*` (11 reducers), `src/actions/index.js` (menu actions, `dispatchAction`, `loadSettings`), `src/utils/{apps,index,bin,general,icons}`, `src/components/{start,taskbar,menu,shared}`, `src/containers/{background,applications/apps/*}`. [S] |
| Total bytes (mirror) | `assets/index.4c11ca2a.js` 2,185,217 B; CSS 90,968 B; `dycalendar` js+css ~27 KB; Spotify font 244 KB; `server.f30e785e.jpg` 22 KB. Whole mirror ≈ 12 MB on disk, 301+ originals recorded in `provenance.json` (wallpapers, `img/icon`, `img/settings`, `img/store`, `img/oobe`, `locales/*`). |
| External requests (live) | Weather widget (`metaweather.com` — a dead service), news widget (news API / bundled `news.json` fallback), Spotify/JioSaavn search, Edge-app iframes of arbitrary sites, Discord embed, `buymeacoffee.com`, `twitter.com`, `github.com`, `win11react-docs…` links, Sentry. In the mirror CSP (`default-src 'none'; connect-src 'self'; frame-src 'none'; media-src 'none'`) all of these fail closed; 0 external requests were attempted during sign-in and a 10 s idle [V]. The Spotify app shows no playable media with `media-src 'none'`. |
| Storage | `localStorage` keys: `wps` (wallpaper index), `locked`, `setting` (whole settings tree), `taskbar-align`, `taskbar`/`desktop`/`pinned`/`recent` (arrays of app names), `installed` (PWA entries from `install foo` / Store), `closeAbout`. **No cookies, no IndexedDB, no `sessionStorage` use.** The mirror replaces `localStorage`/`sessionStorage`/`document.cookie` with a `Map` shim before the bundle loads, so nothing persists. |
| Window events | None. Only `window.onclick` / `window.oncontextmenu` / `window.onload` assignments in `App.jsx` (single handler each — an embedder that sets its own `onclick` on this window silently replaces the shell's click-away logic). |
| Media permissions | `getUserMedia` in Camera (Camera app only); nothing else. With `allow` omitted on the iframe it shows no video. [S] |
| i18n | `i18next-xhr-backend` loads `locales/<lng>/translate.json`; only `en` is mirrored locally (`locales/en`). |

## 3. Shell feature table

"Y" = present and working; evidence tag at the end of Notes.

| Feature | Present | Notes |
|---|---|---|
| Boot / splash | Y | `BootScreen` shows until `WALLBOOTED` (5 s timeout, or `window.onload`). Dispatched by `loadSettings` on start; restart/shutdown dispatch `WALLRESTART` / `WALLSHUTDN` and replay it (`act:"restart"|"shutdn"`). [S][L] |
| Lock screen | Y | Wallpaper `img/wallpaper/lock.jpg`, large clock and date, click to blur and reveal the avatar + "Blue Edge" + **Sign in** button (`WALLUNLOCK` after 1 s animation). Password/PIN input is commented out in source — no credential check, which is what the training scenes need. [S][L] |
| Login | Partial | Fixed single user (`Blue Edge`, avatar `img/asset/prof.jpg`). No user switch, no password. |
| Desktop icons | Y | 9 default (`Blue`, `Unescape`, `Recycle Bin`, `File Explorer`, `Store`, `Browser`, `Github`, `Spotify`, `Buy me a coffee`), left-aligned grid, single-click select, double-click open; icons carry `data-action`/`data-payload` and can be removed from the desktop (`DESKREM`) and re-added (`DESKADD`). [S][L] |
| Icon drag / arrange | N | No dragging, no persisted positions, no rubber-band. Sort by Name/Size/Date modified and icon size Large/Medium/Small are menu toggles (`DESKSORT`, `DESKSIZE`). [S] |
| Desktop context menu | Y | `data-menu="desk"`: View ▸ (Large/Medium/Small icons, Show desktop icons), Sort by ▸, Refresh, New ▸ (Folder/Shortcut/Text Document/Compressed folder — all inert), Display settings, Personalize, Next desktop background (`WALLNEXT`), Open in Terminal. Icon menus via `data-menu="app"`: Open, Delete shortcut, etc. [S] |
| Wallpaper + switching | Y | 18 images in 6 themes (`default`, `dark`, `ThemeA`…`ThemeD`), Settings ▸ Personalization picker, `WALLNEXT`, `WALLSET`, index stored in `wps`. Login/lock wallpaper is separate. [S][L] |
| Dark / light | Partial | `person.theme` (`light`/`dark`), `document.body.dataset.theme`, quick-settings "Theme" tile. Windows are themed through `data-theme`; the Settings ▸ Personalization accent colour is a store field (`person.color`). **`STNGTHEME` alone does not flip `body.dataset.theme` — the DOM write lives in the `changeTheme` action in `src/actions`, so a bridge must call that or set the dataset itself** [V]. |
| Taskbar | Y | Centred or left-aligned (`TASKTOG`, persisted in `taskbar-align`), Start, Search icon, Widgets icon, 5 pinned (`Settings`, `File Explorer`, `Browser`, `Store`, `Spotify`), running indicator, active highlight, widgets button at far left, show-desktop sliver at the far right (`SHOWDSK`), tray chevron (opens the "band" pane via `BANDTOGG`), Wi-Fi/volume/battery cluster, clock + date. Hover preview state exists (`TASKPSHOW`/`prevApp`) but the preview element is hard-disabled (`data-show={tasks.prev && false}`). Right-click taskbar menu (alignment, show/hide search & widgets). [S][L] |
| Start menu / Launchpad | Y | `StartMenu`: Pinned grid (18 default), Recommended list (7), **All apps** with A–Z alphabet jump grid, user + power menu (Lock = `WALLALOCK`, Shut down, Restart → boot replay). Search pane: quick-search chips (`qksrch`: Today in history, Markets today, New movies, Top news), typed query launches an Edge window with Bing (`EDGELINK`). Pinned list is user-editable through `localStorage.pinned`. [S][L] |
| Menu bar | N | Windows has none; per-window menus exist only in Notepad (File/Edit/View). |
| System tray / Quick settings | Y | `SidePane`: six tiles (Wi-Fi, Bluetooth, Flight mode, Battery saver, Theme, Night light) bound to `setting` paths via `STNGTOGG`, brightness slider (`system.display.brightness`, applied through `#brightoverlay`), volume slider (`taskbar.audio`), battery % + charge state. [S][L][V] |
| Notification center | N | No toast store, no banner, no history, no Focus assist. The Widgets pane and the calendar flyout are the only "centre"-like surfaces. Needed for parity: build one (see §9). |
| Widgets | Partial | `WidPane`: weather card, news "TOP STORIES", desktop-style calendar (`dycalendar`), shown by the taskbar Widgets icon. Weather fetches `metaweather.com` (service discontinued) and news fetches a news API; both fail closed in the mirror, so the pane renders empty cards. Bundled `news.json` (38 KB) and `history.json` (81 KB) are static fixtures. [S] |
| Search | Partial | Search pane only offers the four quick-search chips and Bing hand-off through the Edge app. There is **no file/app indexing**, no calculator or unit answers, no clipboard history. [S] |
| Clock / calendar flyout | Y | Clicking the clock opens `CalnWid` (month grid via `dycalendar`, today highlighted). No events. [S][L] |
| Volume / Wi-Fi / battery | Partial | Store fields: `network.wifi.state`, `network.airplane`, `devices.bluetooth`, `taskbar.audio` (0–3 icon level), `system.power.battery`, `system.power.saver.state`. Battery is a static 100 %; "charging" glyph via `Battery.jsx`. Flight mode switches Wi-Fi and Bluetooth off. Tray icons open the quick-settings pane (no separate flyouts). [S][V] |
| Window open / close / min / max | Y | Reducer actions per app: `payload:"full"` (open/focus), `"close"`, `"mnmz"`, `"mxmz"` (toggle `mini`/`full` size), `"togg"` (taskbar button), `"front"`, `"resize"` (snap dims). Opening anim via CSS class; minimise has a CSS transition (`notrans` is applied only during drag). [S][V] |
| Drag | Y | `ToolBar` title bar mousedown mutates `style.top/left` directly, and adds `z9900` while dragging. Not clamped to the work area. [S] |
| Resize | Y | 8 handles (4 edges, 4 corners), min 320×320, mutates `style.width/height` directly. [S] |
| Snap layouts | Y | Hover the maximise button opens the `SnapScreen` flyout with the 6 layouts from `globals.lays` (50/50, 66/34, 33/34/33, 50 + 2×25 stack, 4 quarters, 25/50/25); picking a cell dispatches `{type:<app>, payload:"resize", dim:{width,height,top,left}}`. No drag-to-edge snap or preview; each window can only be put in the cell you click. [S][L] |
| Fullscreen | Partial | Maximise = `size:"full"` (fills the desktop above the taskbar). No F11/"true" fullscreen. [S] |
| Multiple desktops / Task view | N | No Task View, no virtual desktops. |
| Alt-tab / app switcher | N | None. Switching is by taskbar button or clicking a window (`front`). |
| Keyboard shortcuts | N | There are **no** global key handlers in the whole source (`keydown` appears only in the Explorer path box, Edge address bar, Terminal and the dormant lock-screen password field) [S]. No Win key, Alt+Tab, Win+D, Ctrl+Shift+Esc, Alt+F4, Win+L. |
| Right-click inside apps | Partial | Only shell-level `data-menu` menus (`desk`, `task`, `app`). Explorer, Notepad, Terminal have no context menu of their own. [S] |
| File drag-drop | N | None. |
| Multi-language | Y | 14 UI locales via i18next; the mirror only ships `en`. |
| Responsive / mobile | N | Same desktop UI at any width; no touch gestures. |
| Sounds | N | No audio effects (only Spotify app playback). |
| Shutdown / restart / sleep | Y | Start ▸ power: Lock, Shut down, Restart (no Sleep). Shut down/Restart set `booted:false`, lock, `act:"shutdn"`/`"restart"`, then the boot screen replays. A Windows BSOD-style `ErrorBoundary` fallback page exists. [S][L] |

### Defects / quirks worth knowing

1. **App list is mostly decoration.** Of 49 app records, 14 have window components, 7 are external links (`EXTERNAL` → `window.open`, blocked by `sandbox` without `allow-popups`), and about 28 have no `action` at all. Opening them does nothing. [S]
2. **Window geometry is outside Redux.** `apps[icon]` only stores `{size:"mini"|"full"|"cstm", hide, max, z, dim?}` plus `hz` (the top-z counter). Position is whatever the DOM style says, so the store cannot serialise or restore a window layout without reading the element rects. [S][V]
3. **Z-order is a counter, not a list.** `hz` increments on `full`/`front`, and `close` does `hz -= 1`, which can collide z values after close/minimise sequences. `togg` on the topmost window minimises it. [S]
4. **Reducers mutate nested objects in place** (`settings.js`'s `changeVal`, `menu.js`), so naive `subscribe` diffing by reference misses changes. A bridge should deep-compare or send the whole settings tree. [S]
5. **No auth gating on state.** The lock screen is a visual layer only; dispatching `WALLUNLOCK` or setting `locked:false` unlocks. [S]
6. **Weather/news/Spotify depend on dead or external services**; blocked in the mirror. [S]
7. **Global `onclick`/`oncontextmenu` assignments** in `App.jsx` hide every flyout on any click that is not marked `data-action="START…|BAND…|PANE…|WIDG…|CALN…|MENU…"`. Do not assign `window.onclick` from a bridge.

## 4. App table

14 apps have a window component (all under `src/containers/applications/apps/`); `Settings`, `Explorer`, `Terminal` and `Spotify` are the deepest. Others in the 49-app registry are launcher icons only.

| App | Depth | Notes |
|---|---|---|
| File Explorer (`EXPLORER`, 401 lines) | functional | Address bar (type a path + Enter → `FILEPATH`), back/forward history (`FILEPREV`/`FILENEXT`), up (`FILEBACK`), search box, list/grid/details view toggle (`FILEVIEW`), nav pane with Quick access / This PC tree, breadcrumb. File tree comes from `dir.json` (C:, D:, `Users\Blue\{Desktop,Documents,Downloads,Music,Pictures,Videos,Github,OneDrive}`) — **folders only, 0 files, no create/rename/delete**. Special ids `%user% %desktop% %documents% …` (11, verified in the live store [V]). |
| Settings (`SETTINGS`, 419 lines + 16 KB `settingsData.json`) | functional | Pages: System, Bluetooth & devices, Network & internet, Personalization (theme, colour, wallpaper picker), Apps, Accounts, Time & language (language switch), Gaming, Accessibility, Privacy, Windows Update. Most toggles write `setting.*` through `STNGTOGG`/`STNGSETV`; display brightness, night light, theme and Wi-Fi are real. |
| Browser (`MSEDGE`, 253 lines) | functional | Edge look with address bar, a short bookmark list, iframe of the target URL (`#isite`), Bing hand-off for non-URLs. Real external iframes → blank under `frame-src 'none'`. |
| Store (`WNSTORE`, 665 lines + `store.json`) | functional | Home/Apps/Gaming/Movies ribbons from `globals` + `store.json` (fixture), app detail pages, an Install button that adds a **PWA tile** to the registry (`ADDAPP`, persisted in `installed`) — the install state hook. No downloads. |
| Spotify (`SPOTIFY`, 1046 lines, `songs.json` 37 KB) | rich | Largest app: playlists, queue, player bar, JioSaavn search via `axios`; needs network + audio, which the mirror blocks. |
| Terminal (`TERMINAL`, 547 lines) | functional | CMD emulator, **not a shell on the virtual FS**: `echo eval install uninstall python cd dir cls color type start date time exit title hostname login ver systeminfo ipconfig help blue dev`. `cd`/`dir` do walk the `dir.json` tree; `install <url>` adds a PWA app; `start <app>` opens an app. |
| Calculator (`CALCUAPP`, 277 lines) | functional | Standard calculator, keyboard digits, memory row. |
| Notepad (`NOTEPAD`, 41 lines) | basic | One textarea, File/Edit/View menu stubs. Does not read or write the FS. |
| Task Manager (`TASKMANAGER`, 135 lines) | basic | 8 tabs (Processes, Performance, App history, Startup apps, Users, Details, Services, Settings) rendered from the static app registry with fake usage columns; it does not read live windows or end tasks. |
| Whiteboard (`WHITEBOARD`) | functional | `react-canvas-draw`, colour/brush controls. |
| Camera (`CAMERA`) | basic | `getUserMedia` preview; camera denied by policy → blank. |
| Discord (`DISCORD`) | basic | Widgetbot embed (external, blocked). |
| Get Started (`OOBE`, 207 lines) | basic | OOBE wizard, cosmetic. |
| About (`DESKABOUT`) | basic | "About Windows" dialog with a one-time `closeAbout` flag. |
| Mail, Calendar, Photos, Alarms, Maps, Weather, News, Sticky Notes, People, To Do, Voice Recorder, Teams, Skype, … (≈28) | none | Registry entries only (`type:"app"` with no `action`). Mail is a `mailto:` link. |

Not present (needed for `macos27-kimi` parity): mail client, messaging, calendar app, notes, reminders/To Do, photos, media player (Music is Spotify-only), text editor with FS save, activity monitor with live data, clock/timer, in-app app store with install state beyond a PWA tile.

## 5. Filesystem & state model

| Concern | Model | Where |
|---|---|---|
| Files/folders | Class tree, **not** a flat map: `Item{id (random 8 hex), type:'folder'\|…, name, info{icon, spid}, data (children[] or content), host (parent Item)}`; `Bin{tree[], lookup{id→Item}, special{spid→id}}` with `getId`, `getPath`, `parsePath`, `parse(json)`. Loaded from `dir.json` at module load; ids regenerate each load. | `src/utils/bin.js`, `src/reducers/dir.json` (drives `files.data`). |
| Special ids | `%cdrive% %user% %desktop% %documents% %downloads% %music% %pictures% %videos% %github% %onedrive% %ddrive%`. `FILEPATH`/`FILEDIR` accept either. | `Bin.special`. |
| File navigation | `files:{cdir, hist[], hid, view, cpath, data}`; actions `FILEDIR, FILEPATH, FILEBACK, FILEPREV, FILENEXT, FILEVIEW`. | `src/reducers/files.js`. |
| Persistence | None for the FS. `localStorage` keys listed in §2 persist settings only. | — |
| Open windows | `apps[icon] = {name, icon, type, action, size:'mini'\|'full'\|'cstm', hide, max, z, dim?, pwa?, data?}` plus `apps.hz` (top z). `hide:true` = closed; `max:false` + `hide:false` = minimised; `z===hz` = focused. **No rect, no title, no payload per window.** Memory only. | `src/reducers/apps.js`. |
| Settings | `setting:{system:{power:{saver,battery},display:{brightness,nightlight}},person:{name,theme,color},devices:{bluetooth},network:{wifi,airplane},privacy:{location}}`; `STNGTHEME, STNGTOGG(path), STNGSETV({path,value}), SETTLOAD, TOGGAIRPLNMD`. | `src/reducers/settings.js` (key `setting`). |
| Phase | `wallpaper:{locked, booted, dir, act:'restart'\|'shutdn'\|'', src, wps}` — `WALLBOOTED/WALLUNLOCK/WALLALOCK/WALLRESTART/WALLSHUTDN`. No `sleep`/`off` phase. | `src/reducers/wallpaper.js`. |
| Taskbar / Start | `taskbar:{apps[], align, search, widgets, audio, prev*}`; `startmenu:{pnApps, rcApps, hide, menu, showAll, alpha, pwctrl}`; `sidepane:{quicks[], hide, banhide, calhide}`; `widpane`; `desktop:{apps[], hide, size, sort, abOpen}`; `menus` (context menu tree + position). | `src/reducers/*`. |
| Notifications | **None.** | — |
| Registry | `utils/apps.js` default export: `{name, icon, type:'app'\|'action', action (reducer type), payload?}` (49 `app` + `Start/Search/Widget/Unescape` actions); `allApps`, `desktopApps`, `taskApps`, `pinnedApps`, `recentApps` derive from it and from `localStorage` arrays. | `src/utils/apps.js`, `src/utils/index.js`. |

`store` is a module singleton imported by `src/actions/index.js` and by `src/index.jsx`'s `<Provider>`. Nothing is attached to `window`.

## 6. Programmatic control hooks for phase 2

Difficulty: **Easy–Medium** — no patch needed, but there is no `open(app, payload)` API, no window rects, and no notification surface to drive.

### 6.1 Reach the store (verified) [V]

React 18 `createRoot` attaches `__reactContainer$…` to `#root`. Walking its fibre for a node whose `memoizedProps.store.dispatch` is a function returns the Redux store of the `<Provider>`:

```js
const root = document.getElementById('root');
const key = Object.keys(root).find(k => k.startsWith('__reactContainer'));
const stack = [root[key].stateNode.current], seen = new Set();
let store;
while (stack.length && !store) { const n = stack.pop(); if (!n || seen.has(n)) continue; seen.add(n);
  const s = n.memoizedProps && n.memoizedProps.store; if (s && typeof s.dispatch === 'function') store = s;
  if (n.sibling) stack.push(n.sibling); if (n.child) stack.push(n.child); }
```

Result in the mirror after sign-in: `store.getState()` keys `wallpaper, taskbar, desktop, startmenu, sidepane, widpane, apps, menus, globals, setting, files`; 50 keys in `apps` (49 apps + `hz`). This is the *only* hook the mirror needs. A bundle patch (append `window.__w11 = store`) is also possible but unnecessary; it would be pinned to the minified identifier and re-hash.

### 6.2 Verified dispatches [V]

| Goal | Call |
|---|---|
| Open or focus app X | `store.dispatch({type:'EXPLORER', payload:'full'})` (also `CALCUAPP`, `SETTINGS`, `NOTEPAD`, `TERMINAL`, `MSEDGE`, `WNSTORE`, `SPOTIFY`, `TASKMANAGER`, `WHITEBOARD`, `CAMERA`, `DISCORD`, `OOBE`). Verified explorer + calculator open at z 3 and 4. |
| Minimise / close / toggle / front | same type with `payload:'mnmz'` (verified: `max:false, z:-1`), `'close'`, `'togg'`, `'front'`, `'mxmz'` |
| Snap/resize to a rect | `{type:'EXPLORER', payload:'resize', dim:{width:'50%',height:'100%',top:0,left:0}}` — the `dim` object is what `SnapScreen` sends; percent or px (source). |
| Show desktop | `{type:'SHOWDSK'}` (minimises everything) |
| Open browser at URL | `{type:'EDGELINK', payload:'https://…'}` (non-URL text → Bing search URL) |
| Open terminal in dir | `{type:'OPENTERM', payload:'C:\\…'}` |
| Open Explorer at path | `{type:'FILEPATH', payload:'C:\\Users\\Blue\\Documents'}` then open `EXPLORER` (verified `files.cpath` updated). `%documents%` special ids also work. |
| Wallpaper | `{type:'WALLSET', payload:'ThemeA/img1.jpg'}` or `{type:'WALLNEXT'}` (verified `wallpaper.src`). Arbitrary URLs/gradients are **not** supported by the reducer (it indexes a fixed `walls[]`); a bridge sets the background of `.background` directly (the existing `ocean-bridge.js` already hides everything except `.background`). |
| Theme | `{type:'STNGTHEME', payload:'dark'}` changes the store only [V]; also set `document.body.dataset.theme='dark'` (the `changeTheme` action does this). |
| Settings toggle | `{type:'STNGTOGG', payload:'network.wifi.state'}`, `{type:'STNGSETV', payload:{path:'system.display.brightness', value:60}}`, `{type:'TOGGAIRPLNMD'}` |
| Lock / unlock / boot / shutdown | `WALLALOCK`, `WALLUNLOCK`, `WALLBOOTED`, `WALLRESTART`, `WALLSHUTDN` |
| Start / panes | `STARTSHW`, `STARTHID`, `STARTOGG` (verified `startmenu.hide=false`), `PANETOGG`, `BANDTOGG`, `CALNTOGG`, `WIDGTOGG`, `MENUSHOW/MENUHIDE` |
| Desktop icons / taskbar | `DESKADD/DESKREM/DESKSIZE/DESKSORT/DESKTOGG`, `TASKTOG`, `TASKSRCH`, `TASKWIDG` |
| Sync | `store.subscribe(()=>port.postMessage(store.getState()))` — state contains class instances (`files.data` is a `Bin`) so serialise a projection, not the whole tree. |

### 6.3 No-store route (Medium)

- DOM: `.taskbar [value="<icon>"]` buttons, `.desktopCont [data-action][data-payload]` icons, `data-menu` attributes for context menus, `.lockscreen`, `.signInBtn`.
- All taps are driven by `data-action` + `data-payload` attributes read in a `window.onclick`/`dispatchAction` path: clicking an element with `data-action="EXPLORER" data-payload="full"` dispatches the same action.
- Gaps: reading window rects needs `getBoundingClientRect()` on `#<icon>` window nodes; there is no event bus.

### 6.4 How it is integrated today

`desktop-comparison/previews/ocean-bridge.js` is injected only when `previews/windows11/local.html` is loaded with `?oceanShell=1`. Because the page path contains `/windows11/` the bridge picks `SKIN_KEY='win'`. It then **hides the Win11React shell** with CSS (`.App>.bootscreen, .App>.lockscreen, .appwrap>:not(.background), .aboutApp, .getstarted {display:none!important}`) so only the wallpaper `.background` remains, marks every other `body` child `inert`, swallows all non-bridge pointer/keyboard events in the capture phase, and renders its own Windows skin (`ocean-skin-win.js`, fallback "plain" skin) over a `MessageChannel` protocol v2 where the parent owns `DesktopState`. No Win11React reducer, icon or app is used at runtime today — **Win11React serves as a passive wallpaper backdrop plus a local-asset host**. The parent talks only in bounded intents (`open-app`, `focus-window`, `move-window`, `resize-window`…) and the skin positions windows in a 1000×600 logical space.

## 7. Embedding risks

| Risk | Detail | Mitigation |
|---|---|---|
| Opaque origin storage | Under `sandbox="allow-scripts"` `localStorage` throws. The mirror's `local.html` installs a `Map`-backed `localStorage`/`sessionStorage` and an empty `document.cookie` before the bundle executes, so the reducers' `localStorage.getItem/setItem` calls work and nothing persists [S][V]. | Keep the shim; seed it from the parent if you want pre-set `wps`/`taskbar`/`desktop`/`setting`. |
| CORS / module script | `local.html` uses `<script type="module" crossorigin src="./assets/local.js">` and a stylesheet from origin `null`. | Serve with `Access-Control-Allow-Origin: *` (the existing server and my test server do). |
| CSP | `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; media-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`. The inline script before the bundle needs `'unsafe-inline'`; no `eval`. `media-src 'none'` kills Spotify/Camera audio and video. | Keep as shipped; add a nonce for the bridge script if `'unsafe-inline'` is dropped. |
| `fetch` rewrite | The inline shim rewrites `fetch('/locales/…')` and `fetch('/img/…')` to `/previews/windows11/…`, so the mirror only works when the server root is `desktop-comparison/`. | Serve from that root (as `server.mjs` does); do not move the folder. |
| External requests | Weather (dead `metaweather.com`), news, JioSaavn, Edge iframes, Discord widget, Sentry. All blocked by CSP; none attempted in my 10 s run [V]. Edge shows blank frames. | Use only mock pages inside the browser app of the final desktop. |
| Popups | `EXTERNAL` actions call `window.open`. Without `allow-popups` nothing happens (silent). | None. |
| Camera / microphone | Camera app only. | No `allow="camera"`; keep `Permissions-Policy: camera=(), microphone=()`. |
| Global handlers | `window.onclick`, `window.oncontextmenu` (always `preventDefault`), `window.onload`. | Never assign these from the bridge; use `addEventListener`. The bridge already swallows events targeted outside its root in the capture phase. |
| Timers | `setInterval` 1 s clock in `Taskbar`; the 5 s boot timeout. Hidden frames keep running. | Pause or remove the iframe when not visible. |
| React fibre access | The store-via-fibre trick depends on React 18 internals (`__reactContainer$…`) and `Provider` props; React upgrades can break it. | Pin to the mirrored bundle hash `0c59a424…bcd5cc` (SHA-256 recorded in `provenance.json`) and fail closed. |
| Mutating reducers | `changeVal`/`menu` mutate in place; `subscribe` selectors may not detect changes. | Project to a plain object and compare by JSON. |

## 8. Licensing / provenance

- **Project code: CC0-1.0** (`LICENSE` 7,048 B is the CC0 legal text; mirrored as `previews/windows11/LICENSE.txt`). Repo: `github.com/blueedgetechno/win11React`, mirrored source-asset commit `afb02e797106c208314abbf837ec11bf50da9d62` (`provenance.json`). The deployed build (`win11.blueedge.me`) was not matched to that commit.
- **Not covered by CC0:** Windows, Microsoft, Edge, Xbox, Office, Outlook, Cortana, Skype, Teams, OneDrive logos and Fluent-style icon art; Windows 11 "Bloom" wallpapers; Spotify, Discord, Twitter/X, GitHub, Pinterest logos; Spotify web font; `react-canvas-draw` (MIT) and other npm dependencies keep their own licences. Treat the artwork as **private evaluation only** (as `provenance.json` and `desktop-comparison/README.md` already state); redistribute only the code.
- **Mirror:** `desktop-comparison/previews/windows11/` (≈12 MB; originals plus `local.html` and `assets/local.js` derived copies). `original.html` and `assets/index.4c11ca2a.js` are byte-identical to the deployment (hashes in `provenance.json`); `local.js` is the bundle with the local adaptations. `download-windows11.mjs` reproduces it.
- **Run offline:** `node desktop-comparison/server.mjs` and open `/previews/windows11/local.html` (or the comparison page).

Screenshots (in `docs/desktop-parity/screens/`): `win11react-live-login.png`, `-live-start.png`, `-live-quick-settings.png`, `-live-settings.png`, `-live-window-snap.png`, `win11react-mirror-windows.png`.

## 9. Reuse value for a final Windows desktop (must reach `macos27-kimi` parity)

The parity baseline in `macos27-kimi.md` §9 asks for 13 Must items. Win11React fully covers about 3 of them; it is mostly useful for **visuals, the Start/Search/Quick-settings layout, and snap layouts**.

### Worth lifting (CC0 code)

| Component | Source | Value |
|---|---|---|
| Snap layout table | `reducers/globals.js` `lays` (6 layouts with `dim` + `br` corner flags) and `SnapScreen` in `utils/general.jsx` | Gives Win11 snap-layout flyout and the exact percentage rects; maps to the "Snap layouts" **Should** item. |
| Start menu structure | `components/start/start.jsx` + `startmenu.js` | Pinned/Recommended/All apps/alphabet jump/power menu. Matches the "App launcher" **Must** (needs real search added). |
| Quick settings pane | `components/start/index.jsx` `SidePane` + `sidepane.js` | The Wi-Fi/Bluetooth/Flight/Saver/Theme/Night light tile model bound to settings paths; extend with Focus, brightness, volume to match `sys`. |
| Settings tree & `changeVal` path writer | `reducers/settings.js`, `settingsData.json` | Fits the "Settings app with the same panes' state" **Must** (replace in-place mutation). |
| Special-id path resolver | `utils/bin.js` `parsePath/getPath/special` | Tiny and tidy; a good Explorer address-bar model. The node schema must be replaced by the flat `nodes` map for parity. |
| Taskbar/desktop/context-menu markup | `components/taskbar`, `components/menu`, `menu.js` | `data-menu` driven context menus (desk/task/app) are simple to keep; add icon drag + positions. |
| Window drag/resize math | `ToolBar` `toolDrag` in `utils/general.jsx` | Reference only; the final shell should keep rects in its store. |
| Terminal CMD emulator | `apps/terminal.jsx` | Easy base for a Windows-flavoured terminal, but must be re-pointed to the virtual FS (current `dir` walks `dir.json` only). |
| Calculator, Notepad, Whiteboard, Task Manager | `apps/*.jsx` | Small and self-contained. Task Manager is cosmetic (needs live window data); Notepad needs FS save. |
| Lock/boot/login screens | `containers/background` | Visual reference for blur-reveal lock and the BSOD fallback. |

### Do not lift / must be rebuilt for parity

1. **State model**: `apps[icon]` flags + DOM-mutated geometry cannot give `{id, appId, title, rect, minimized, fullscreen, hidden, payload, z}` or a multi-instance `open(app, payload)`. Rebuild windows in the parent's store (the ocean `DesktopState` already does).
2. **No notification model, no global search, no Task View, no Alt+Tab, no keyboard shortcuts, no sounds, no widgets with data, no file contents, no app depth for mail/messages/calendar/notes/photos/clock.** All of these are **Must/Should** items in the macOS baseline and need new code in the Windows skin; Win11React has nothing to borrow here besides look.
3. **Network fixtures** (weather, news, Spotify search, Edge iframes, Discord) are dead or blocked; replace with offline data.

### Recommendation

Keep Win11React as (a) the **wallpaper/asset host** (already done: wallpapers, icons, locales, Segoe-like icon set under `img/`), (b) the visual reference for the Windows skin, and (c) a source of the snap layouts, Start/Quick-settings information architecture and the settings path-writer. Build the final Windows desktop's window manager, FS, notifications, search and apps on the parent-owned store used for the macOS skin; do not adopt Win11React's reducers.
