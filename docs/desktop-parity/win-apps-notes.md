# win-apps: Windows parity apps over the shared world

## GOAL

All 21 canonical apps exist in the Win11React build (`desktop-comparison/win11-final`), read only the parent-owned world (`state.world`), and change it only through `emit(intent)` with shapes the parent model (`ui/desktop/world-model.js`) accepts.

## DONE WHEN

| Criterion | Status | Evidence |
|---|---|---|
| Every canonical app opens and renders world data in a test build | Done | 21/21 render checks; `screens/final-win-apps-<app>.png` (inspected) |
| Mutations change world state (store state checked) | Done | `desktop-comparison/win11-final/verify/apps.mjs`, report `verify/last-apps-report.json` (63/63 on the production build) |
| Switching world re-renders apps without reload | Done | mail and files swap W1 → W2 (other user, mailbox, files, dark → light, pink accent); no navigation; `final-win-apps-swap-*.png` |
| No network requests | Done | 111 requests, all to `127.0.0.1:4360`; 0 blocked; 0 console errors; iframe `sandbox="allow-scripts"` |
| No private data copies | Done | apps read `useWorld()` only; local state is UI-only (selection, open tab, draft text until blur/save, timer) |

## Files (owned)

| Path | Role |
|---|---|
| `src/reducers/world.js` | Whole world; initial state = seed copy; `OCEAN_WORLD_APPLY` |
| `src/ocean/world-helpers.js` | Selectors (fs, paths, mail, notes), data-intent builders with exact item shapes, scene-choice gating, `emit` |
| `src/ocean/appRegistry.js` | `CANONICAL_APPS`, `APP_META`, `appRegistry`, `getApp`, `appIdFromNative` |
| `src/ocean/sync-world-model.mjs` | Copies `ui/desktop/world-model.js` → `src/ocean/world-model.js` and the seed → `apps/ocean/world-seed.json`; `--check` |
| `src/containers/applications/apps/ocean/*` | Mail, Chat, Notes, Calendar, To Do, People, Photos, Media Player, Clock, Sticky Notes, Authenticator, Windows Update, shared UI kit, styles, placeholder art |
| `apps/{explorer,notepad,terminal,edge,taskmanager,store,calculator,whiteboard}.jsx` | Rewritten as world-bound content components (default export) |

## Run

```sh
cd desktop-comparison/win11-final
npm run build                 # prebuild refreshes the vendored model + seed
node verify/apps.mjs          # renders, mutations, swaps, network log (production build)
```

See `verify/README.md` for the playwright-core path and port. Its test worlds (W1 with a lure mail, scene page, MFA prompt, alarms, updates, processes; W2 another profile) live only in the script and are applied at runtime.

## Known limits

- Settings is shell-owned (`SettingsContent`); win-apps only checked that it renders.
- Calendar invites (`event.invite`, a string) are shown; there is no accept/decline op in the model.
- Media playback is simulated (no audio; `media-src 'none'`). Photos and covers are generated SVG placeholders.
- Scene choices from ordinary gestures fire only when `world.scene.highlight` names the item; the V2 model decides whether a choice applies.
