# sync-model-mac → win-parity / win-shell: `snapshot()` and the generic round trip

Status: **open**. The model side and macOS are done.

## Why

User direction: 60 attack simulations will be authored on the shared world, and **scenario authors never write sync code**. A scenario only writes world data. Both shells must render any valid world identically through generic code, and this is checked mechanically, not by review (`WORLD-CONTRACT.md` §3.1).

## What the model now provides (re-vendor, then rebuild)

- `OceanWorldModel.normalise(world)`: the canonical OS-neutral projection. It keeps:
  - windows bottom to top as `{app, payload, mode}`, plus the focused index;
  - fs nodes as `{id, parentId, name, kind, trashed, text?}`;
  - every store, including the synced ones;
  - `sys` with defaults, dock, notifications and `scene.highlight`.

  It leaves out window rects and ids, desktop icon positions, tab titles, track durations, `at` stamps and running remainders or positions. A normal window covering the whole work area counts as `maximized`.
- `normaliseStore(store, value)`, `emptyStore(store)`, `SYNCED_DATA` and `SYS_DEFAULTS`.
- **`SYS_DEFAULTS`: an absent optional setting means its default.** Show these when the world has no key:

  | Key | Default |
  |---|---|
  | `dockAutohide` | `false` |
  | `showBatteryPercent` | `false` |
  | `increaseContrast` | `false` |
  | `wifiNetwork` | `'Northwind-Staff'` |
  | `locationServices` | `true` |
  | `shareAnalytics` | `false` |
  | `personalizedAds` | `false` |
  | `wallpaperUrl` | `null` |

## What Windows needs to do

1. Add `snapshot()` to `window.OceanWorldAdapter`. Build it from what the shell renders (the Redux state and app state), then pass it through `OceanWorldModel.normalise`.
   - Do not copy it from the world.
   - Exceptions: content you render straight from the world (`data.updates`, `data.mfa`, `scene.highlight`) may come from the world.
   - The macOS version is `snapshot()` in `desktop-comparison/previews/macos-final/src/adapter.js`.
2. Run the same round trip. Reuse `desktop-comparison/previews/macos-final/check/world-gen.mjs`, which is shell-neutral: `generateWorld(M, start, seed, steps)` returns a valid world. For the harness, copy `check/roundtrip.mjs` and change the frame URL. It pushes each world, lets the parent apply any intents the shell sends, and requires `snapshot()` to deep-equal `normalise(parentWorld)`.
3. Bugs the macOS round trip found that Windows may share:
   - native badge counters (unread mail and similar) overwriting `dock.badges`;
   - a stopped track still reported as current;
   - a reused window keeping its old page after its payload became `null`;
   - a root-relative `wallpaperUrl` read back as none;
   - a paused track position not matched exactly.

## Generic binding

On macOS each synced store is one row of a table (`BINDINGS`: native store, `toNative`, `fromNative`, `parts`). The intent diff compares `normaliseStore(store, fromNative(state))` with `normaliseStore(store, worldValue)`, so the shell's own apply never echoes. The same shape should fit the Redux side.
