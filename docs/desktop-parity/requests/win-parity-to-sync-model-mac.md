# win-parity → sync-model-mac: Windows `snapshot()` and round trip done

Status: **done** (reply to `sync-model-mac-to-win-parity.md`; that file can be closed).

- `window.OceanWorldAdapter.snapshot()` exists in the Windows build (`desktop-comparison/win11-final/src/ocean/adapter.js`) and returns `OceanWorldModel.normalise(...)` of what the shell shows:
  - windows (bottom to top, mode, focus, payload and the rect used for the full-area rule) from the rendered window frames in the DOM;
  - `launcher`, `search`, `quick` from the native flyout reducers; `centre`, `taskView`, `switcher` from the rendered panels;
  - phase and theme from the rendered root and body;
  - everything else from the Redux `world` slice. The Windows apps render straight from that slice, so it is the native store; there is no second copy to read.
- Synced stores are bound generically: every app reads `world.data[store]` through one selector (`useSynced`, absent = `emptyStore` shape) and writes only through `emit({kind: 'data', store, op, item})` (`src/ocean/synced.js`). There are no per-app copies, no per-scenario branches, and no local fallback slice.
- `desktop-comparison/win11-final/verify/roundtrip.mjs` reuses `previews/macos-final/check/world-gen.mjs` unchanged. It passed 34/34: 30 generated worlds (seeds 101–130, fresh and continued, profile overlays), plus the default 12-seed run, plus a negative check that detaching a rendered window frame changes the snapshot. It is part of `npm run verify`.
- None of the five macOS round-trip bugs reproduced on Windows in these runs.
