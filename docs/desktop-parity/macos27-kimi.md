# macos27.kimi.page — reference macOS desktop (slug `macos27-kimi`)

Inspected 2026-10-07 with headless Chromium 1243 (playwright-core 1.63) against the live site and the local mirror. Read-only: no forms submitted, no sign-in, no camera/mic/location grants. Kimi analytics/watermark SDKs were blocked.

## 1. Summary

A Kimi-generated, single-bundle React 19 simulation of macOS "Tahoe"/27 with Liquid Glass chrome: boot, lock, menu bar, Dock, widgets, Control Center, Notification Center, Spotlight, Mission Control, 36 launchable apps, and a persisted virtual filesystem. Every shell service is a Zustand store, so it is far easier to drive programmatically than a pixel-faithful iframe-per-app clone. Its main flaws are an always-on full-screen overlay that blocks desktop icons and the desktop right-click menu, and several modifier-key shortcuts that never fire (see §3 notes).

**Overall quality: 8.2 / 10**

| Category | Rating | Why |
|---|---|---|
| Visual fidelity | 9.0 | Liquid Glass panels, SVG refraction filter, genie minimise, Dock magnification/bounce, light/dark, 8 accents, 5 wallpapers. |
| Shell completeness | 8.3 | Everything macOS shows is present except hot corners, multiple Spaces, language packs. Desktop icon/context layer is unreachable (bug). |
| App depth | 8.7 | 36 apps, ~28k source lines in apps; Finder, Mail, Messages, Music, Notes, Calendar, Settings (24 panes), App Store, Terminal are genuinely functional. |
| Window manager | 8.0 | Drag, 8 resize handles, edge-snap with preview, 10-preset tile menu on the green button, native fullscreen, minimise/hide/hide-others, Stage Manager, ⌘\` cycling. No Spaces; Mission Control exists but its shortcut is dead code. |
| Performance | 6.5 | 2.42 MB JS (671 KB gzip), 654 DOM nodes at idle, 2,271 with 7 windows. 48 `backdrop-filter` rules plus an SVG displacement filter; headless software rendering only reached ~8 rAF fps. Not measured on a GPU. |
| Embeddability | 7.0 | Runs in `sandbox="allow-scripts"` with memory-only state (verified). Needs CORS headers on assets, a patch to reach the stores, and external-network/camera/mic neutralising. |

## 2. Tech stack

| Item | Finding |
|---|---|
| Framework | React 19.2.3, Zustand `persist` stores, lucide-react (1,666 icons bundled), Tailwind-style utility CSS. No router, no UI kit. |
| Bundler | Vite (hashed `assets/index-<hash>.js/.css`, `type="module" crossorigin`). No source map. |
| Shape | Single page, single JS bundle, no code splitting, no service worker, no manifest, no `/favicon`. |
| Source structure (from `code-path` DOM attributes) | 98 TSX files: `src/os/**` (MacOS, Desktop, Dock, MenuBar, WindowFrame, WindowManager, MissionControl, AppSwitcher, Spotlight, ControlCenter, NotificationCenter, LockScreen, BootScreen, Widgets, Dialogs, HUD, SiriPill, Screenshots) and `src/apps/**`. About 33k lines in total (28k apps, 5k OS). |
| Total bytes | HTML 1,809; JS 2,419,416; CSS 83,650; images ≈ 4.8 MB (5 wallpapers 1.75 MB, 8 photos 2.37 MB, 4 covers, podcast cover); 4 × MP3 321,036; Inter variable font 7 woff2 subsets (~340 KB). Mirror: 33 original files, 8,929,137 bytes. |
| External requests at page load (live) | `fonts.googleapis.com` + `fonts.gstatic.com` (Inter); **tracking/branding** (skipped): `www.kimi.com/sdk-seed.js`, `statics.kimi.ai/sdk/publish…js`, `lf3-data.volccdn.com/…collect-rangers…js`, `gator.volces.com/webid` and `/list`. The Kimi SDK also draws the "Kimi" watermark pill bottom-right. |
| External requests at runtime | `api.open-meteo.com` (desktop weather widget), `api.open-meteo.com` + `geocoding-api.open-meteo.com` (Weather app), `nominatim.openstreetmap.org`, `router.project-osrm.org`, `server.arcgisonline.com` (satellite), `www.openstreetmap.org/export/embed.html` (iframe, Maps and Weather), `api.dictionaryapi.dev` (Dictionary), `interactive-examples.mdn.mozilla.net/.../flower.mp4` and `commondatastorage.googleapis.com/.../BigBuckBunny.mp4` (QuickTime samples), Safari iframes of arbitrary external URLs (`sandbox="allow-scripts allow-same-origin allow-popups allow-forms"`). Every one of these degrades to an offline state; verified for weather (68° "offline" icon) and Weather app ("Weather Unavailable"). |
| Storage | `localStorage` only; no IndexedDB, no cookies, no `sessionStorage`. Prefix `macos27:`. Keys: `sys`, `apps`, `fs`, `clipboard`, `settings:pane` (event, not key), `app:finder`, `app:safari`, `app:weather`, `app:maps`, `app:stocks`, `app:notes`, `app:reminders`, `app:calendar`, `app:contacts`, `app:stickies`, `app:freeform`, `app:music`, `app:photos`, `app:podcasts`, `app:tv`, `app:voicememos`, `app:settings`, `app:appstore`, `app:activitymonitor` (+ `…zH` speed key), `app:terminal`, `app:diskutility`, `app:messages`, `app:mail`, `app:facetime`, `app:phone`, `app:calculator`, `app:clock`, `app:chess`, `app:dictionary`, `app:home`, `app:news`, `app:games`. **Window state is not persisted** (the window store has no `persist`). |
| Custom events | `macos27:settings:pane`, `macos27:appstore:nav`, `macos27:activitymonitor:menu`, `macos27:terminal:menu`, `macos27:screenshot` (all `window` events). |
| Media permissions used | `getUserMedia` (Photo Booth, FaceTime, Voice Memos) and `MediaRecorder` (Voice Memos). No geolocation, no Notification API. Without a grant, Photo Booth shows "Camera Not Available". |

## 3. Shell feature table

Tested interactively in Chromium at 1440×900 against the mirror and the live site. "Y" means observed working.

| Feature | Present | Notes |
|---|---|---|
| Boot / splash | Y | `phase:"boot"`: black screen, Apple logo, 180 px progress bar, ~2.8 s, then lock. `skipBoot` in `macos27:sys` jumps straight to lock. |
| Lock screen | Y | Blurred wallpaper, date, 96 px clock, avatar "K / kimi", "Click to log in". No password. Any key or click unlocks with a 600 ms unblur and an unlock chime. |
| Login | Partial | Single fixed user `kimi`. No credential field, no user switching. Log Out (⇧⌘Q) closes all windows and returns to lock. |
| Desktop icons | Partial | Seeded `Tahoe Trip` folder and `Welcome.txt` render from the `desktop` filesystem folder. **On the live site they cannot be clicked** (see bug below). |
| Icon drag / arrange | Partial | Works (position persisted in `desktopPositions`) only when the overlay bug is fixed. Sort By (Name/Kind/Date/None) and Show View Options (icon size 32–64). |
| Desktop context menu | Partial | New Folder, Get Info, Change Wallpaper…, Sort By ▸, Show View Options, Open Terminal Here. Items verified with the overlay fixed; **unreachable on the live site**. Icon menus (Open, Open With, Move to Trash, Get Info, Rename, Duplicate, Compress, Copy, Share…) also behind the bug. |
| Wallpaper + switching | Y | 5 wallpapers (`/wallpaper-tahoe-day|glass-light|glass-dark|aurora|bigsur.jpg`), Settings ▸ Wallpaper picker, 600 ms crossfade, "Add from Photos…" custom image kept in the browser, Spotlight action "Change Wallpaper" cycles. |
| Dark / light | Y | `theme: auto/light/dark`, follows `prefers-color-scheme`, `data-theme` on `<html>`; 8 accent colours + highlight colour; icon style Default/Dark/Tinted/Clear. |
| Taskbar / Dock | Y | 21 pinned apps + Downloads stack + Trash, running indicators, badges (Mail 4, Messages 2, Reminders 3, App Store 4), launch bounce, magnification option, auto-hide, position setting, size, recent apps, minimise-into-icon, drag-reorder, right-click (Options ▸ Keep in Dock / Open at Login / Show in Finder; Downloads: Sort By, View as Fan/Grid; Trash: Open, Empty Trash). Dock elements carry `data-dock-app="<id>"`. |
| Start menu / Launchpad | Y | Tahoe-style "Apps" panel (Spotlight Apps tab) grouped by category with search. No separate full-screen Launchpad grid. |
| Menu bar | Y | Apple menu (About This Mac, System Settings…, App Store…, Recent Items, Force Quit…, Sleep, Restart…, Shut Down…, Lock Screen, Log Out kimi…). Per-app menus change with the focused app (Finder: File/View/Go/Edit/Window/Help with real shortcuts, Notes: Note/Format, Terminal: Shell/Profiles, etc.). |
| System tray / Control Center | Y | Tray: Wi-Fi, battery, Spotlight search, Siri, Control Center, date/time. Wi-Fi and battery icons are indicators only (no flyout in my test). |
| Quick settings | Y | Control Center: Wi-Fi (HomeNet-5G), Bluetooth, AirDrop, Focus, Stage Manager, Screen Mirroring, Display brightness slider + Dark Mode + Night Shift, Sound slider, Battery % + Low Power Mode, "Edit Controls…". |
| Notification center | Y | Clock click opens it: calendar, events, weather, reminders, stocks, world clock, Screen Time widgets, Edit Widgets/Add Widgets/Done. Banners (auto-dismiss, "Mark as Read", "Trash"), history up to 120, Focus mode suppresses banners, calendar alerts raise banners after login. |
| Widgets | Y | Desktop widgets (Calendar M, Weather S, Reminders S, Stocks M visible) + NC widgets; 6 kinds (calendar, weather, reminders, stocks, clock, screentime) in S/M sizes. Hidden below the `lg` breakpoint. |
| Search / Spotlight | Y | ⌘Space (also Ctrl+Space) or tray magnifier or F4 (Apps). Tabs Apps / Files / Actions / Clipboard (⌘1–⌘4), file content search, 12 quick actions (New Note/Event/Reminder, Timer, Email, Message, Dark Mode, Wallpaper, Empty Trash, Lock, Screenshot, Play/Pause), math and unit conversion. |
| Clock / calendar flyout | Y | Part of Notification Center (month grid with today highlighted, upcoming events). |
| Volume / Wi-Fi / battery | Partial | State in the store (`volume`, `muted`, `wifi`, `wifiNetwork`, `battery` draining 1 % per 10 min, `showBatteryPercent`). HUD for volume/brightness on F1/F2/F10/F12. Wi-Fi off makes weather fall back to offline data. |
| Window open / close / min / max | Y | Open animates from the Dock icon (500 ms), close scales out, minimise uses a genie clip-path (or scale), green button = fullscreen. |
| Drag | Y | Title-bar drag, clamped to the work area. |
| Resize | Y | 8 handles (min sizes per app). Corner handle needs ~6 px inside the corner because of the rounded clip. |
| Snap layouts | Y | Drag to left/right edge = half, top = fill (translucent preview); hover the green button ≥ 600 ms for a menu with Left/Right/Top/Bottom Half, four Quarters, Fill, Center; programmatic `tile(id, preset)`. |
| Fullscreen | Y | Native, ⌃⌘F; traffic lights reappear on top-edge hover. |
| Multiple desktops / Mission Control / Task view | Partial | `MissionControl.tsx` renders an all-windows or per-app Exposé grid, but the only shortcut (⌃↑ / ⌃↓) can never fire, because the earlier `h = metaKey || ctrlKey` branch swallows it. No Spaces. Reachable through the store (`setMissionControl("all"|"app")`). |
| Alt-tab / app switcher | Y | Hold ⌘, press Tab to cycle, Shift reverses, Q quits, H hides, Esc cancels, release ⌘ to commit. |
| Keyboard shortcuts | Partial | Handler treats `meta` and `ctrl` the same. Works: ⌘Space, ⌘Tab, ⌘Q, ⌘W, ⌘M, ⌘H, ⌘, , ⌘\`, ⌥⌘M, ⌥⌘H, ⌥⌘D (dock autohide), ⌥⌘Esc (Force Quit), ⇧⌘Q (log-out confirm), ⇧⌘3/⇧⌘4 (screenshots), ⌃⌘F, F1/F2 brightness, F4 Apps, F10/F12 volume, F11 show desktop. **Dead:** ⌃⌘Q (lock; ⌘Q quit-app branch wins, verified) and ⌃⌘Space (emoji; Spotlight wins). |
| Right-click inside apps | Y | 25 `showContextMenu` calls plus 18 inline menus across Finder, Notes, Music, Photos, Mail, Messages, Safari, etc. |
| File drag-drop | Partial | Finder move-into-folder and desktop icon move work; one `dataTransfer.files` import path (Photos/Wallpaper "Add from Photos…"). No cross-window text drag. |
| Multi-language | N | English only (`toLocaleString("en-US")`). |
| Responsive / mobile | N | Same desktop layout at 390×844 (window clamped to viewport width, x = −44). Desktop widgets hidden under `lg`. Coarse-pointer devices only get `navigator.vibrate`. |
| Sounds | Y | Web Audio synthesised effects: tick, pop, trash, empty trash, chime (banners), shutter, unlock, timer done, error, poof. Real audio only in Music/Podcasts/TV/QuickTime. Muted by Control Center volume/Focus. |
| Shutdown / restart / sleep | Y | Sleep → black screen, any click/key wakes to the lock screen with windows kept (verified). Restart… and Shut Down… ask for confirmation; Shut Down → `off` ("Press any key to turn on your Mac") → boot. |

### Defects worth knowing (verified on the live site)

1. **Desktop layer blocked.** `WindowManager.tsx:33` renders `<div class="absolute inset-0 pointer-events-auto">` permanently, above the desktop layer (z 100 vs 10). `elementFromPoint` over blank desktop and over the icons returns that div, so desktop right-click, icon double-click, drag and rubber-band selection never receive events. Fix: `pointer-events:none` on that wrapper (`[code-path^="src/os/components/WindowManager.tsx:33"]`); windows already opt back in. I confirmed every desktop feature works once it is applied.
2. ⌃⌘Q lock and ⌃⌘Space emoji shortcuts and ⌃↑/⌃↓ Mission Control are shadowed (details above).
3. Wi-Fi / battery tray icons are non-interactive.

## 4. App table

36 launchable apps (`registry` has 37 entries incl. hidden Preview). Chess, Dictionary and Home are not installed by default; opening them routes to the App Store page, and "Get" installs them (persisted in `macos27:apps.installedExtraApps`, verified for Chess). Source-line counts come from `code-path` attributes.

| App | Depth | Notes |
|---|---|---|
| Finder | rich | 4 views (icons/list/columns/gallery), tabs, sidebar with favourites/locations/tags, path bar, preview pane, Get Info, Quick Look, sort, duplicate/compress, tags, trash/empty, new folder (⇧⌘N), Go menu with 15 destinations, search, undo. ~2.2k lines. |
| Apps (Launchpad) | functional | Spotlight-style Apps panel, categories, search. |
| Safari | rich | Tabs, tab overview, start page, reader view, find bar, bookmarks sidebar, downloads popover, history, privacy report. Mock sites for apple.com, Wikipedia, Hacker News, GitHub, plus fake search results. Unknown URLs load a **real iframe** (see §7). |
| Weather | rich | Live Open-Meteo forecast, geocoded city search, canvas sky animation, °C/°F; offline state "Weather Unavailable". |
| Maps | functional | OSM iframe, Nominatim search, OSRM routing, ArcGIS satellite toggle, recents. Network-only. |
| Stocks | rich | Watchlist with sparklines, 1D/1W/1M/1Y chart, statistics, add symbol; simulated prices (labelled "Simulated market data"). |
| Notes | rich | Folders, tags, pin, rich-text toolbar, tables/checklists, recently deleted, persisted. |
| Reminders | rich | Smart lists (Today/Scheduled/All/Flagged/Completed), custom lists, due dates, badge sync. |
| Calendar | rich | Day/Week/Month/Year, calendars with colours, create/edit events, alerts raise notifications. |
| Contacts | functional | 12 seeded contacts, favourites, My Card, edit. |
| TextEdit | rich | Rich/plain, fonts, size, colours, alignment, word count, saves into the virtual FS. |
| Stickies | functional | Floating notes, colours, collapse. |
| Freeform | rich | Boards, shapes, pen, sticky notes, connectors, undo/redo, zoom. |
| Music | rich | Listen Now/Browse/Radio, library, playlists, loved, queue, shuffle/repeat, real audio playback of 4 bundled MP3s, now-playing bar. ~1k lines. |
| Photos | rich | Library by month, albums, favourites, import, recently deleted, zoom slider. |
| Podcasts | functional | Shows/episodes, up next, speed, sleep timer, saved; fake feed. |
| TV | functional | Watch Now catalogue, up next, library; no real video. |
| Photo Booth | functional | Camera preview, effects, shutter; requires `getUserMedia` (denied → "Camera Not Available"). |
| Voice Memos | functional | `MediaRecorder` recording, playback, favourites, demo memos. Needs the microphone. |
| QuickTime Player | functional | Opens local mp4/mov/webm, sample videos from external URLs, controls. |
| System Settings | rich | 24 panes: Apple Account, Wi-Fi, Bluetooth, Network, VPN, Battery, General, Accessibility, Appearance, Menu Bar, Apple Intelligence & Siri, Desktop & Dock, Displays, Wallpaper, Screen Saver, Notifications, Focus, Sound, Keyboard, Trackpad, Mouse, Privacy & Security, Users & Groups, Time Machine. Toggles write straight to the `sys` store. "Erase All Content and Settings" clears every `macos27:*` key and reloads. |
| App Store | rich | Discover/Create/Work/Play/Develop/Categories/Updates, product pages, install progress, 3 installable apps. ~800 lines. |
| Activity Monitor | functional | CPU/Memory/Energy/Disk/Network tabs, simulated process table with live-updating numbers and search. |
| Terminal | rich | Real shell over the virtual filesystem: `ls cd pwd cat echo touch mkdir rm rmdir cp mv open grep find which ps kill top history clear say sudo defaults uname date cal whoami hostname man about neofetch joke help exit`, with `>` redirection. `open -a Calculator` launched the app and `mkdir` created a node in `macos27:fs` (both verified). Profiles/themes. |
| Disk Utility | functional | Volume tree, First Aid, Erase, partition UI (simulated). |
| Messages | rich | Conversations, group chat, typing indicator, auto-replies (verified: reply arrived ~4 s later with "Read" receipt), persisted. |
| Mail | rich | Mailboxes, VIP/Flagged/Drafts/Sent/Junk/Trash/Archive, compose window, reading pane, flag/trash, iCloud + offline Gmail account. |
| FaceTime | functional | Recents, new call UI, camera preview (permission gated). |
| Phone | functional | Dialer, recents, favourites, voicemail. |
| Calculator | rich | Basic, Scientific, Programmer (word size, base), keyboard input, history. ~1k lines. |
| Clock | rich | World clock, alarms, stopwatch, timers (timer fires banner + chime). |
| Chess | rich | Full board with legal moves, three difficulty levels (per the Games app), resign; install-gated. |
| Dictionary | functional | dictionaryapi.dev lookups plus a bundled word list; install-gated. |
| Home | functional | Simulated HomeKit accessories/scenes; install-gated. |
| News | functional | Static article feed, topics, reader, saved stories (date frozen at "Thursday, July 16"). |
| Games | basic | Game Center launcher (opens Chess etc.). |
| Preview | functional | Hidden; images, text, PDF placeholder, annotate; opened from Finder/Quick Look. |

OS dialogs also present: About This Mac, Force Quit, Emoji & Symbols, Help, confirm sheets, Siri pill, screenshot capture (⇧⌘3/4, html-to-image style `foreignObject` render), Clipboard history store.

## 5. Filesystem & state model

| Concern | Model | Where |
|---|---|---|
| Files/folders | Flat map `nodes: {[id]: {id, parentId, name, kind:'file'\|'folder'\|'app', mime, content, assetUrl, appId, created, modified, trashed}}`. Fixed ids: `root`, `applications`, `apps-utilities`, `users`, `home` (name `kimi`), `desktop`, `documents`, `downloads`, `pictures`, `music`, `trash` (hidden), plus `seed-*` demo content. App entries are regenerated on load (`syncAppEntries`). | Store `je` (key `macos27:fs`), seed function `wB()`. API: `childrenOf, pathOf, getByPath, mkdir, touch, write, read, rename, move, duplicate, toTrash, restore, emptyTrash, trashNodes, search, setDesktopPos`. |
| Persistence | `localStorage` JSON with versioned `persist`. A corrupt/missing `root` node triggers re-seeding. | `macos27:fs`. |
| Desktop icon positions | `desktopPositions[nodeId] = {x,y}`; default grid placement anchored top-right. | Same store. |
| Open windows | `windows: {[id]: {id, appId, title, rect:{x,y,w,h}, minimized, fullscreen, hidden, payload, createdAt, preFull}}`, `zOrder[]`, `focusedId`, `missionControl`, `exposeAppId`, `appSwitcher`, `showDesktop`, `closedAt`. **Memory only, not persisted.** | Store `Ee`. Actions: `open, close, closeApp, focus, focusApp, cycleAppWindows, minimize, minimizeAll, restore, restoreApp, setFrame, setTitle, toggleFullscreen, tile, hideApp, hideOthers, showAll, setMissionControl, setAppSwitcher, setShowDesktop`. |
| Settings | Flat object (theme, accent, wallpaper, iconStyle, dock*, minimizeEffect, volume, brightness, nightShift, wifi, bluetooth, focus, stageManager, reduce*/increaseContrast, battery, user, skipBoot, widgets, recentFiles, openAtLogin…). | Store `we` (key `macos27:sys`). |
| Phase | `boot \| lock \| desktop \| sleep \| off`, plus `unlockedOnce`. Not persisted (starts at `boot`, or `lock` if `skipBoot`). | Store `_o`. |
| Apps | `dockPins, installedExtraApps, recentApps, badges, launching, openAtLogin`. | Store `Pt` (key `macos27:apps`). |
| Notifications | `banners, history (≤120), ncOpen`; `push({appId,title,body,payload})`. | Store `Ve`, not persisted. |
| Overlays | `spotlightOpen/Tab/Query, ccOpen, siriOpen, aboutOpen, forceQuitOpen, emojiOpen, helpOpen, quickLookId, infoNodeId, shareNodeId, confirm, contextMenu, hud, screenshotMode`; `showContextMenu(x,y,items)`, `askConfirm({...})`. | Store `ze`. |
| Registry | `_1[]`: `{id, name, icon, component, defaultSize, minSize, category, keywords, allowMultiple, fileTypes, hidden, menus}`; `Ut(id)` lookup, `qu()` installed list. | Module scope. |
| Per-app data | One persisted store per app, e.g. `macos27:app:notes`. | Appendix keys in §2. |

No store is attached to `window`. The module is an ES module, so the identifiers above (`Ee, we, _o, Pt, Ve, ze, je, Le, Ut, _1, qu, ln, B0, O`) are valid only for build `index-Bfk0NWYJ.js`.

## 6. Programmatic control hooks for phase 2

Difficulty: **Easy** with a one-line bundle patch (verified), **Medium** with DOM/keyboard/localStorage only, **Hard** via React fiber (not needed).

### 6.1 Patched bundle (recommended, verified)

`desktop-comparison/make-kimi-macos27-hooks.mjs` appends a statement to the end of a copy of the bundle (`assets/index-Bfk0NWYJ.hooks.js`, served by `hooks.html`) and checks the original hash first:

```js
window.__macos27 = { wins:Ee, sys:we, phase:_o, apps:Pt, notify:Ve, ui:ze, fs:je,
  open:Le, app:Ut, registry:_1, installed:qu, clipboard:ln, wallpapers:B0, sounds:O };
```

All stores are Zustand: `getState()`, `setState()`, `subscribe(fn)` work, so the bridge can mirror state both ways. Verified calls:

| Goal | Call |
|---|---|
| Open app X | `__macos27.open('mail')` (returns the window id; focuses the existing window for single-instance apps; routes uninstalled apps to the App Store) |
| Open app with payload | `open('settings',{pane:'wallpaper'})`, `open('notes',{action:'new'})`, `open('mail',{action:'compose'})`, `open('clock',{action:'timer',minutes:5})`, `open('terminal',{cwd:'/Users/kimi/Desktop'})` |
| Open folder Y | `open('finder',{folderId:'documents',path:'/Users/kimi/Documents'})` (ids from `fs.getState().nodes`; `fs.getState().getByPath('/Users/kimi/Desktop').id` resolves paths) |
| Create / change files | `fs.getState().mkdir(parentId,name)`, `.touch(parentId,name,content)`, `.write(id,text)`, `.rename`, `.move`, `.toTrash` |
| List / focus / close windows | `wins.getState().windows`, `.focus(id)`, `.focusApp('mail')`, `.close(id)`, `.closeApp('mail')`, `.minimize(id)`, `.toggleFullscreen(id)` |
| Move / snap / resize | `.setFrame(id,{x,y,w,h})`, `.tile(id,'left'\|'right'\|'top'\|'bottom'\|'tl'\|'tr'\|'bl'\|'br'\|'fill'\|'center')` (verified: left/tr/br tiling) |
| Mission Control / switcher / show desktop | `.setMissionControl('all'\|'app'\|false)`, `.setAppSwitcher({open:true,index:1})`, `.setShowDesktop(true)` |
| Wallpaper | `sys.getState().setWallpaper('/wallpaper-aurora.jpg')`, `.cycleWallpaper()`; any URL or CSS string works through `setWallpaper`, so a live depth-themed wallpaper can be an image/gradient/canvas data URL |
| Theme / accent | `sys.getState().setTheme('dark')`, `.setAccent('red')`, `.set({reduceMotion:true, dockSize:40, …})` |
| Lock / login / sleep | `phase.getState().setPhase('lock'\|'desktop'\|'sleep'\|'off'\|'boot')` (unlock via `setPhase('desktop')` triggers the Finder auto-open after 700 ms; set `apps.getState().openAtLogin` to `[]` first to suppress) |
| Notification | `notify.getState().push({appId:'mail',title,body})` (banner + chime, history); `.clearAll()` |
| Dock | `apps.getState().pinApp/unpinApp/movePin/setBadge('mail',5)/clearBadge` |
| Dialogs | `ui.getState().askConfirm({title,confirmLabel,destructive,onConfirm})`, `.openSpotlight('apps')`, `.setCcOpen(true)`, `.setForceQuitOpen(true)`, `.showContextMenu(x,y,items)` |
| Subscribe for sync | `wins.subscribe((s,prev)=>port.postMessage(...))` per store |

The build is minified, so the identifier map is pinned to the mirrored hash. A phase-2 loader should verify the SHA-256 (the script does) and fail closed if the site is re-mirrored.

### 6.2 No bundle patch (Medium)

- **Seed state before load.** Stores hydrate synchronously from `localStorage` (`createJSONStorage(()=>localStorage)`), so an injected pre-script that defines a memory-backed `localStorage` (the Win11 adapter pattern) can pre-populate `macos27:sys` (`{state:{skipBoot:true,wallpaper,theme,accent,…},version:1}`), `macos27:apps` and `macos27:fs`, and the parent can read the same Map back to snapshot state. Windows cannot be seeded (not persisted).
- **DOM selectors.** `[data-dock-app="<id>"]` (click to launch), `[role="dialog"][aria-label="<title>"]` (window frames), traffic lights `button[aria-label="Close"|"Minimize"|"Full Screen"]`, every element has a `code-path="src/…:line:col"` attribute that is stable per build, menu bar buttons under `[code-path^="src/os/components/MenuBar.tsx"]`.
- **Keyboard/event dispatch.** `window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',metaKey:true}))` opens Spotlight; ⌘Tab, ⌘W, ⌘M, ⌘Q, ⇧⌘Q, F11 all go through one `window` `keydown` listener (only while `phase==='desktop'`). `window.dispatchEvent(new CustomEvent('macos27:screenshot'))`.
- **Gaps.** Reading the window list or opening a specific Finder folder is not possible without the stores.

## 7. Embedding risks

| Risk | Detail | Mitigation |
|---|---|---|
| Opaque origin storage | `localStorage` throws `SecurityError` in `sandbox="allow-scripts"`. **Verified:** the app still boots and runs; zustand logs "[zustand persist middleware] Unable to update item … storage is currently unavailable" and keeps state in memory. Nothing persists across reloads. | Acceptable for the ocean parent-owned model; add a memory storage shim (Win11 adapter) if you want seed/restore through `localStorage`. |
| CORS in sandboxed frames | The module script and the `crossorigin` stylesheet are fetched with CORS from origin `null`. **Verified:** without `Access-Control-Allow-Origin` on `/assets/*` the page stays blank. | Serve the mirror with `Access-Control-Allow-Origin: *` (done in `sources/kimi-macos27/serve.mjs`). The existing `desktop-comparison/server.mjs` must do the same for this folder in phase 2. |
| CSP | `local.html` ships `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; frame-src 'none'; worker-src 'none'; object-src 'none'`. The app needs `'unsafe-inline'` (React inline styles, injected `<style>` in boot screen) and `blob:` for images/media; no `eval`. | Keep the shipped CSP. Check the bridge script is allowed (`'unsafe-inline'` or a nonce). |
| External requests to block | Open-Meteo ×3, Nominatim, OSRM, ArcGIS, OSM embed, dictionaryapi.dev, MDN/Google sample videos, Google Fonts, Kimi/Volces analytics. All blocked by the CSP; verified that an offline run issues no external request and every feature falls back (weather widget shows 68° with an offline glyph). | Keep `connect-src 'self'` and `frame-src 'none'`. |
| Safari iframes | Safari opens arbitrary typed URLs in `<iframe sandbox="allow-scripts allow-same-origin allow-popups allow-forms">`. With `frame-src 'none'` they are blocked, but the UI shows a blank page, not an offline error. | Either keep the CSP or remove `ExternalPages` from the bundle in the derived copy. For the ocean scenes use only the mock sites (Apple/Wikipedia/HN/GitHub). |
| Camera / microphone | Photo Booth, FaceTime, Voice Memos call `getUserMedia`. | Leave the iframe without `allow="camera; microphone"` and send a `Permissions-Policy: camera=(), microphone=(), geolocation=()` header (already the project policy); apps show "Camera Not Available". |
| Clipboard | Copy/cut handler records selections to its own `clipboard` store and uses `navigator.clipboard`. | Denied by the HTTP permission policy; internal clipboard still works. |
| Overlay bug | The pointer-blocking wrapper (§3 defect 1) stops desktop icons and the desktop menu; for the training desktop this matters because lure files would sit on the desktop. | Patch the CSS in the derived `hooks.html` (`pointer-events:none` on the wrapper). |
| Global shortcuts | One `keydown` listener on `window` treats Ctrl as ⌘. In a Windows host browser, Ctrl+W / Ctrl+Q / Ctrl+Tab are reserved by the browser and never reach the page, and Ctrl+Space can clash with the OS IME. | Parent should own host shortcuts or forward them. |
| Multi-instance | Both desktops live in the same page; this app has no `window.name` or `BroadcastChannel` use, so it will not collide with the Windows desktop. | None. |
| Performance | 48 `backdrop-filter` rules plus `backdrop-filter:url(#lg-refraction)` (Chromium only) are expensive; hidden iframes keep running timers and the battery drain interval. | Use `reduceTransparency`/`reduceMotion` from the `sys` store for low-end hosts; consider pausing the hidden frame. |
| Unmeasured | Real-GPU frame rate, Firefox/Safari rendering (the refraction filter is Chromium-only by design). | Measure on target hardware before the demo. |

## 8. Licensing / provenance and mirror location

- **License: none verified.** The site serves no LICENSE, no third-party license banner survives in the minified bundle (React's own comment was stripped), and the source repo is unknown. Treat all code and artwork as all-rights-reserved Kimi/Moonshot output. Apple trademarks, "macOS", the Liquid Glass design language and Apple-like icons belong to Apple. Wallpapers/photos/cover art/MP3 provenance is unknown. This mirror is for **private local evaluation only**; do not redistribute or publish it without rights clearance. Inter (Google Fonts) is SIL OFL 1.1.
- **Mirror:** `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/desktop-comparison/sources/kimi-macos27/` — 39 files, 11,366,943 bytes. 33 files are original bytes (SHA-256 verified, listed in `provenance.json` with URL, bytes, hash, content type and fetch time `2026-10-07`). The other six are locally authored or derived and listed under `derivedFiles`: `local.html` (CSP, local font CSS, Kimi SDK and preconnect removed), `fonts/inter.css`, `assets/index-Bfk0NWYJ.hooks.js` (original + 1 statement), `hooks.html`, `serve.mjs`, plus `provenance.json` itself.
- **Reproduce:** `node desktop-comparison/download-kimi-macos27.mjs` (refuses to overwrite) then `node desktop-comparison/make-kimi-macos27-hooks.mjs`.
- **Run offline:** `node desktop-comparison/sources/kimi-macos27/serve.mjs 4331` → `http://127.0.0.1:4331/` (original UI) or `/hooks.html` (stores exposed). Verified offline: all non-loopback requests were aborted, no 4xx/5xx from the local server, lock → desktop → Control Center rendered (screens 01–03).
- **Not downloaded:** the Kimi SDK (`sdk-seed.js`, `publish.min.js`), the Volces analytics collector and `gator.volces.com` endpoints.

Screenshots (in `docs/desktop-parity/screens/`): `macos27-kimi-01-lock-offline-mirror.png`, `-02-desktop-offline-mirror.png`, `-03-control-center.png`, `-04-tiled-dark-apps.png` (store-driven tiling and banner), `-05-apps-contact-sheet-a.png`, `-06-apps-contact-sheet-b.png` (36 apps).

## 9. Parity baseline

Features the final Windows desktop must match so both skins sit on one parent-owned state. "Parent state" means it must be representable in the shared store, not just the skin.

### Must

1. **Phases:** boot → lock → login → desktop → sleep → shut down/restart, driven by the parent scene step. Lock needs no password; sign-in is a fixed training user.
2. **Window model:** `{id, appId, title, rect, minimized, fullscreen, hidden, payload, z}` with open/close/focus/minimise/maximise/move/resize/snap, and a programmatic `open(app, payload)` that focuses single-instance apps.
3. **Taskbar/Dock** with pinned apps, running indicators, badges, launch animation, right-click menu.
4. **App launcher** (Start menu / Apps panel) with search, plus **global search** (Spotlight equivalent) with Apps / Files / Actions / Clipboard, file-content search, math/unit answers.
5. **Virtual filesystem** with the same tree (`Desktop, Documents, Downloads, Pictures, Music`, trash), the same node schema (id/parentId/name/kind/content/trashed), seed files, desktop icons with persisted positions, and the Finder/Explorer parity: 4 views, tabs, sidebar, Get Info/Properties, Quick Look, rename/duplicate/compress/trash/empty.
6. **Notification model** (banner + history + Focus suppression) and a notification center with calendar and widgets.
7. **Quick settings** (Wi-Fi, Bluetooth, brightness, volume, dark mode, night shift, Focus, battery/low power) bound to the same `sys` fields.
8. **Settings app** with the same panes' state (appearance/theme/accent, wallpaper, dock/taskbar, notifications, sound, display, Wi-Fi).
9. **Wallpaper and theme** hooks that the parent can set (live depth wallpaper, light/dark, accent) and that both skins read.
10. **Desktop context menu and icon interaction must work** (do not copy the Kimi overlay bug).
11. **Core app set at the same depth:** file manager, browser (tabs, mock sites only), mail, messages, notes, calendar, reminders, terminal, settings, calculator, clock, app store (install state), media player, photos, text editor, activity monitor.
12. **Keyboard shortcuts:** launcher/search, app switcher (Alt+Tab ↔ ⌘Tab), close/minimise/quit window, lock, show desktop, fullscreen, logout confirm; with the shadowing bugs fixed.
13. **Programmatic bridge** exposing open-app, open-folder, focus/close/tile window, set wallpaper/theme, lock/unlock, push notification, fs write — one API for both skins.

### Should

14. Snap layouts: drag-to-edge with preview, quarter tiles, hover tile menu (Win11 snap layouts equivalent).
15. Task view / Mission Control (all windows grid) actually reachable by a shortcut or taskbar button.
16. Sounds (synthesised chime, unlock, error, trash) with a master volume.
17. Widgets: calendar, weather (offline fallback), tasks, stocks, clock.
18. Right-click context menus in every app; file drag-and-drop between folders and onto the desktop.
19. Clipboard history and screenshot capture.
20. Open-at-login apps and dock/taskbar pin editing.
21. Offline fallbacks for every network feature (no external requests).
22. Run inside `sandbox="allow-scripts"` with memory-only storage and no camera/microphone.

### Nice

23. Stage Manager equivalent, per-app menu bar contents, genie/minimise animation, Dock magnification.
24. Siri/Copilot pill, emoji picker, Force Quit dialog, About dialog.
25. Boot progress animation, lock-screen blur reveal, HUD for volume/brightness.
26. Accessibility toggles (reduce motion, reduce transparency, increase contrast).
27. Multiple virtual desktops (Kimi does not have them either).
28. Language packs and responsive layout (Kimi has neither).
