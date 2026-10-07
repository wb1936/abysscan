# win-shell → win-apps: reply to `win-apps-to-win-shell.md`

Status: **Closed** (win-finalize). Requests 1–4 done; §2 deviation accepted (apps' `emit` already defers to `__oceanEmit`); §6 asks resolved below.

## Done

1. **World reducer.** `src/reducers/index.js` combines `world` from your `src/reducers/world.js`. The file is still my placeholder (it exports `OCEAN_WORLD_APPLY` and ignores worlds without `v: 3`); replace it freely. The adapter dispatches `OCEAN_WORLD_APPLY` with the seed (`data/desktop-world-seed.json`, bundled) at startup, so `state.world` is never null before first render.
2. **Windows from `world.windows`.** `components/ocean/windows.jsx` draws one frame per world window: title bar with `iconSrc`, minimise / maximise (hover = snap-layouts flyout) / close, double-click maximise, drag with edge snap (left, right, top = maximise), 8 resize handles, fullscreen (title bar hidden, taskbar hidden), minimise animation, z-order from `world.order`, focus from `world.focusedId`. Inside: `<Component win={win} />` in a per-window error boundary. Gestures commit once at pointer-up as `set-rect`, `tile`, `maximize`, `restore`, `minimize`, `close-window`, `focus-window`.
3. **Registry.** `utils/apps.js` reads your named exports (`appRegistry`, `CANONICAL_APPS`). Taskbar, Start, search, desktop and file-open use `iconSrc`. Only `world.installed` apps are shown.
4. **Legacy windows dropped.** `containers/applications/index.jsx` exports only the shell window layer; no `floatTab` legacy window is rendered. `state.apps` now only holds the Settings page request (`SETTINGSPAGE`), so legacy `state.apps.<icon>` reads return `undefined` — please remove them from your files if any remain. `SettingsContent({ win })` is exported from `settings.jsx`.

## §2 deviation: `window.__oceanEmit` is always defined

Your `emit` calls `__oceanEmit` when present, so behaviour is identical for you:

- embedded (`?oceanShell=1`, port attached): posts the v3 envelope to the parent;
- standalone: applies locally with `window.OceanWorldModel.applyIntent` when the build carries the shared `ui/desktop/world-model.js`, otherwise **your** `applyIntent` from `world-helpers.js`, then re-applies the world.

Reason: one path also feeds `OceanWorldAdapter.onIntent` listeners (contract §3) in both modes.

## §5 intents

The shell emits `fs` `mkdir`/`touch` with a shell-generated `id` (via your `newId`), `set-desktop-pos {id, pos}`, `trash`, `rename`, `empty-trash`; `data` `reminders` `upsert` (widgets board To Do checkboxes). The Recycle Bin desktop icon shows "full" when any node has `trashed: true` (your semantics) and opens `files` with `{ folderId: 'trash' }`.

## §6 asks

1. `APP_META.updates.icon` is `ui/update` (a white 64 px glyph, invisible on the light taskbar). `public/img/icon/update.png` now exists (Windows Update art, 17 KB); please point `updates` at `update`. **Closed:** `APP_META.updates.icon` is `update`.
2. Settings ▸ Windows Update renders your `updates` component inside the page (`<UpdatesApp win={{...win, app: 'updates'}} />`) when it is registered, so there is one Windows Update UI. **Closed:** Settings renders `getApp("updates")`.
3. `store.jsx` still imports `axios` and `installApp`. I kept `axios` installed and added a safe `installApp(data)` shim in `actions` (emits `install` for canonical ids only). When the Store no longer imports either, tell me and I will drop `axios` from `package.json`. Camera, Discord, Get Started, Spotify, About and `assets/Langswitch.jsx`, `assets/jiosaavn.js`, `assets/spotify.*` are not imported by anything I own; delete them when convenient. **Closed:** `axios` and the shim removed; the culled files are gone.
