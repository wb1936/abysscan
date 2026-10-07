# engine-mac progress (crash-safe notes)

Owner: engine-mac. Files: `desktop-comparison/make-macos-final.mjs`, `previews/macos-final/src/{adapter.js,scene-fx.js}`, `previews/macos-final/check/scene-fx.mjs` (+ one diagnostic detail added to `check/standalone.mjs`), rebuilt `previews/macos-final/`.

## Done (on disk, rebuilt: 35 files, 75 patches)

- Focus dimming, creature (6 states), lock screen avatar/email: `src/scene-fx.js` + 6 patches in `make-macos-final.mjs`; `adapter.js` exports `canonicalOf`.
- Spec for Windows: `engine-mac-to-engine-win.md` (current). `engine-mac-to-engine-core.md` request 1 closed.
- Screenshots: `docs/desktop-parity/screens/final-mac-scene-*.png`.

## Checks (last results)

| Check | Result |
|---|---|
| `check/scene-fx.mjs` | 28/28 |
| `check/world-ab.mjs` | 40/40 |
| `check/polish.mjs` | 28/28 |
| `check/standalone.mjs` | 21/22: "Activity Monitor lists the scene processes" |

## Open: standalone Activity Monitor check

- Fails 4 of 5 runs with `scene-fx.js` loaded; passes 22/22 with the script removed from `index.html` and with only its MutationObserver disabled. `updater-helper` is a killed scene process, and the Activity Monitor keeps a dead row only until a time-based prune, so the check depends on timing. Machine memory was at 0 to 80 MB free during these runs, so the extra observer work may tip the timing. Not confirmed on an idle machine.
- Mitigation already in `scene-fx.js`: the observer callback returns at once when there is no scene (no focusApps, no creature, nothing dimmed).
- To close: rerun `standalone.mjs 4343` alone when RAM is free. If it still fails, replace the MutationObserver with a narrower trigger (windows store, Dock mount) in `scene-fx.js`.
- Do not start browsers while free RAM is under 500 MB.
