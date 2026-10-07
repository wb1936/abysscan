# integrate progress (parent world store, scene projection, both final shells)

## GOAL

Make the system ready for building exploit/attack demos on the final Windows and macOS desktops: one parent-owned world, the CONTRACT-V2 scene projected into it, both shells embedded with bridge v3, runtime configuration from the backend.

## DONE WHEN

- The flagship `network-abuse-abyss`, one deception scene and one sunlight run-file scene play end-to-end on both OSes with a mid-scene swap, on the attack and the safe path (screenshots inspected).
- `node --test tests/*.test.mjs` passes.
- `SCENE-AUTHORING.md` is written.

## Status: met

| Item | Result | Evidence |
|---|---|---|
| Parent world store | `ui/desktop/desktop.js` fetches `/api/desktop/world?profile=` (falls back to the seed), validates with `OceanWorldModel`, applies `world-intent`s, pushes `world` to the visible shell, `world-active` on swap. v2 shell wiring removed (not kept behind a flag). | `tests/desktop-ui.test.mjs` (16 tests) |
| Scene projection | `ui/desktop/scene-world.js`: mail, pages, files, MFA prompts, code texts, updates rows, processes, banners, `world.scene`; scene choices and toast/sign-in mapping back to V2 | `tests/scene-world.test.mjs` (7 tests, all 30 scenes, both paths) |
| Overlay + debrief | OceanFx over the active shell, targets from world windows; parent-drawn debrief window with replay / pick another / close / proof | `final-integrate-*-attack-*.png`, `*-debrief-*.png` |
| Runtime config | Overlay `data/desktop-profiles/deception-midnight.json` via the API; live `window.OceanDesktop.patchWorld` / `replaceWorld` | `final-integrate-config-01…05` |
| Server | `createAppServer({ shellOrigin })` (loopback only) sets `frame-src` and `/api/desktop-templates/status.shellOrigin`; serves `/world-model.js`, `/scene-world.js`; readiness check targets the final shells | `tests/browser-integration.test.mjs` |
| E2E (Chromium, real clicks) | worm fell (Win → swap at consent → Mac Allow → attack on Mac → swap during attack → debrief on Win), worm safe (Mac Junk), twilight fell (Mac sign-in → swap at code page → Win Verify), twilight safe (swap at sign-in → Mac Not now), sunlight fell (Win attachment → swap at Downloads → Mac opens file), sunlight safe (Mac → Win Delete), config. 67/67 checks, 0 non-loopback requests, 0 page errors | `C:/Temp/pw-kimi/integrate-e2e.mjs`, `screens/final-integrate-*.png` (25) |
| Unit suite | 256/256 pass (253 before; no pre-existing failures) | `node --test tests/*.test.mjs` |

Open requests: `requests/integrate-to-mac.md`, `requests/integrate-to-win-apps.md`.
