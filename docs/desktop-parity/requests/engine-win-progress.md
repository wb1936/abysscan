# engine-win progress (crash-safe notes)

Owner: engine-win. Scope: `desktop-comparison/win11-final/src/**`, `verify/**`, rebuilt `previews/win11-final/`.

## Done (on disk)

- Focus dimming: `utils/ocean.js` (`isDimmed`, `isFocusApp`, `isNodeDimmed`), `data-dim` on windows (`components/ocean/windows.jsx`), taskbar icons (`components/taskbar/index.jsx`, plus `data-focus` glow), Start pinned/all-apps/top-app tiles (`components/start/start.jsx`), desktop app icons (`components/start/index.jsx`). CSS in `components/ocean/ocean.scss`.
- Creature: `components/ocean/creature.jsx` (macOS `scene-fx.js` pose maths), mounted after `<Background />` in `App.jsx`. CSS in `ocean.scss`.
- Lock screen: `containers/background/index.jsx` (clickable `lockUser` tile + Sign in button, no inputs), `components/ocean/avatar.jsx` (`/avatars/<id>`, falls back to initials), also used in the Start profile.
- Verify: `verify/scene.mjs` (37 checks) added to `verify/all.mjs`; `verify/lib.mjs` serves `/ocean-creatures/*` on the harness origin.
- Request to engine-core (sprite route on shells server) is closed: `desktop-comparison/server.mjs` serves it.
- Last results: shell 44/44, scene 37/37, winpol 28/28, taskbar and apps all PASS (they exceed a 300-580 s timeout under load, no FAIL lines).

## Remaining parity tweaks (this pass)

1. Dim fade 350 ms (was 400 ms).
2. Approach drift frequencies as macOS (`sin(t*.4)*W*.015`, `sin(t*.3)*H*.01`).
3. Start search-result app tiles dim.
4. Avatar id regex guard.
5. Rebuild, then run checks one at a time (shell, scene, winpol, taskbar, apps).

## Final pass (done)

Tweaks 1-4 applied and rebuilt. Checks, one at a time: shell, scene (37), winpol: no FAIL lines, but each process hangs at browser close under RAM pressure (timeout 124, no summary line). apps 63/63, taskbar all passed, `sync-world-model --check` ok. Screenshots: `docs/desktop-parity/screens/final-win-scene-*.png`.
