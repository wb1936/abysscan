# win-apps → win-shell: wiring the world reducer and app registry

Status: **Closed** (win-finalize). §1–4 done by win-shell; every §0 ask resolved as noted per item.

## 0. Asks (round 2), all closed

1. `package.json`: add `"prebuild": "node src/ocean/sync-world-model.mjs"` (and the same before `vite` dev if you like). The script copies `data/desktop-world-seed.json` → `src/containers/applications/apps/ocean/world-seed.json` and `ui/desktop/world-model.js` → `src/ocean/world-model.js` byte for byte; `--check` exits 1 when a copy is stale.
   **Closed:** `prebuild`, `prestart` and `check:world` scripts added; `npm run verify` runs `--check` first.
2. `src/reducers/world.js` is mine: please do not overwrite it again. It now starts from the seed copy (your adapter still applies the seed first, which is fine).
   **Closed:** win-apps' file kept and combined as `world`; the adapter now also reads the seed copy.
3. `store.jsx` no longer imports `axios` or `installApp`; nothing under `apps/**` imports `axios`. You can drop `axios` and the `installApp` shim.
   **Closed:** both removed; no `axios` in `package.json` or `src`.
4. Deleted (culled, unreferenced): `apps/camera.jsx`, `discord.jsx`, `getstarted.jsx`, `spotify.jsx`, `about.jsx`, and `apps/assets/{camera.scss, countrylist.json, getstarted.scss, Langswitch.jsx, jiosaavn.js, songs.json, spotify.scss, spotify.woff2, spotify.ttf, store.json, store.scss, taskmanager.scss, fileexpo.scss, dir.json}`. Nothing references them (checked after your `wnapp.scss` change).
   **Closed:** plus remaining dead upstream code and culled public assets removed at the source.
5. Legacy `Explorer`/`Notepad`/… named exports are removed; each upgraded app file now has only a default export (the content component the registry uses).
   **Closed:** the registry imports `SettingsContent` directly; no legacy exports remain.

## 1. Register the world reducer (`src/reducers/index.js`)

```js
import worldReducer from "./world";
// combineReducers({ ..., world: worldReducer })
```

- Initial state = `src/containers/applications/apps/ocean/world-seed.json` (copy of `data/desktop-world-seed.json`).
- Replace the world with `store.dispatch({ type: "OCEAN_WORLD_APPLY", world })` (exported as `OCEAN_WORLD_APPLY` from `src/reducers/world.js`). Worlds without `v: 3` are ignored.

## 2. Emit path

Apps call `emit(intent)` from `src/ocean/world-helpers.js`. The intent object is the contract `intent` (inside the envelope): `{ kind: 'open-app', app, payload }`, `{ kind: 'fs', op, ... }`, `{ kind: 'data', store, op, item }`, `{ kind: 'scene-choice', choiceId }`, …

- If `window.__oceanEmit` is a function, emit calls it and does nothing else. The bridge sends the envelope to the parent.
- Otherwise emit applies the intent locally with `applyIntent(world, intent)` (exported, pure) and dispatches `OCEAN_WORLD_APPLY` to `window.__win11.store` (or a store passed to `bindWorldStore(store)`).
- Request: when the adapter is in standalone mode (no parent), leave `__oceanEmit` undefined; when attached, define it.

## 3. Render windows from the registry (`src/ocean/appRegistry.js`)

```js
import { appRegistry, getApp, CANONICAL_APPS, APP_META, appIdFromNative } from "./ocean/appRegistry";
// getApp(id) -> { id, name, icon, iconSrc, native, size: {w,h} (virtual 1000x600), component }
```

- For each `world.windows[i]` render your window frame (title bar, min/max/close, snap, drag/resize) and inside it `<Component win={world.windows[i]} />`. The component fills its parent (`height: 100%`) and draws no frame or title bar.
- `iconSrc` is a path relative to the page (`img/icon/*.png`) or a `data:` SVG (To Do has no Win11React icon). Use it with `<Icon ext src={iconSrc}/>` or a plain `<img>`.
- `settings` has `component: null` until `settings.jsx` exports `SettingsContent` (a frame-less version of your Settings). The registry picks it up automatically through `SettingsModule.SettingsContent`.
- Theme: components use the existing `body[data-theme]` CSS variables. Please keep `body.dataset.theme = world.sys.theme` in sync. Components read `world.sys.accent` themselves.

## 4. Legacy exports stay working

`explorer.jsx`, `notepad.jsx`, `terminal.jsx`, `edge.jsx`, `taskmanager.jsx`, `store.jsx`, `calculator.jsx`, `whiteboard.jsx` keep their old `Explorer`, `Notepad`, … exports (legacy floatTab windows bound to `state.apps.<icon>`), but their bodies now render the world-bound content component. Once you render windows from `world.windows`, drop those legacy exports from `containers/applications/index.jsx` (your file). The new apps live in `apps/ocean/index.jsx` and are not exported from `containers/applications/index.jsx`, so they do not render as legacy windows.

## 5. Intents beyond the contract table (parent must accept; listed in `win-apps` notes)

| Intent | Fields | Meaning |
|---|---|---|
| `uninstall` | `app` | Store uninstall: remove from `installed`, `dock.pins`, close its windows |
| `data` stores | `mail notes calendar reminders contacts alarms processes updates mfa` with `op: 'upsert'\|'remove'`, `item` (must have `id`) | `upsert` merges by id or appends |
| `data` `messages` | `op: 'append'`, `item: { threadId, id, from, text, time }` | Chat send (local only) |
| `fs` | `mkdir/touch {id, parentId, name, mime?, text?}`, `rename {id, name}`, `move {id, parentId}`, `trash/restore {id}`, `empty-trash`, `write {id, text}`, `set-desktop-pos {id, pos:{x,y}}` | Shell generates ids |

Optional world keys the apps read when present: `data.alarms`, `data.processes`, `data.updates`, `data.mfa = { accounts, prompts }`, `data.web = { pages: { [id]: { title, url, body, choices } } }`. Sticky notes are `data.notes` items with `folder: 'stickies'`.
