# Goal evidence: synced Windows 11 and macOS desktops

The raw output of the final verification run is in `evidence-run.txt`, captured by the orchestrator on the finished builds.

| Requirement | Evidence |
|---|---|
| High-quality macOS, based on macos27.kimi.page | `desktop-comparison/make-macos-final.mjs` builds `desktop-comparison/previews/macos-final/` from the private mirror `sources/kimi-macos27` (66 fail-closed patches, mirror hashes verified). Screens: `screens/final-mac-*.png`, `screens/final-macfin-*.png`. Checks: `check/world-ab.mjs` 27/27, `check/polish.mjs` 28/28, `check/standalone.mjs` 22/22. |
| High-quality Windows 11, any base | Win11React (CC0) source in `desktop-comparison/win11-final/`, built to `previews/win11-final/`. `npm run verify`: shell 44/44, taskbar all pass, apps 63/63, winpol 28/28. Screens: `screens/final-winfin-*.png`, `screens/final-winpol-*.png`. |
| Same level: visible apps and capabilities | `PARITY.md`: shell feature matrix and app matrix. Both shells have the same 21 canonical apps (`CANONICAL_APPS` in `ui/desktop/world-model.js`), with culls listed. |
| Synced state | One parent-owned world (`ui/desktop/world-model.js`, `ui/desktop/desktop.js`, `ui/desktop/scene-world.js`). Contract: `WORLD-CONTRACT.md`. `tools/e2e/desktops-e2e.mjs` passes 67/67: three detailed scenes with a mid-scene OS swap, on both paths. `tools/e2e/all-scenes-e2e.mjs` passes 60/60: **all 30 scenes** with real clicks in both shells, attack path with a swap and safe path or patched replay; the coverage table is in `tools/e2e/README.md`. Both runs had zero non-loopback requests. Screens: `screens/final-integrate-*.png`. |
| Dynamic: theme, wallpaper, enabled apps, hosted data, Vultr backend | `GET /api/desktop/world?profile=<slug>` returns the seed (`data/desktop-world-seed.json`) plus the overlay in `data/desktop-profiles/<slug>.json`. Live run: the seed gives dark/blue/Alex Rivera/21 apps, `deception-midnight` gives light/green/Sam Novak/12 apps, and `example-dark` gives dark/purple/Jordan Blake/16 apps. Live updates go through `window.OceanDesktop.replaceWorld` / `patchWorld`; the e2e config checks pass. The backend contract is in `SCENE-AUTHORING.md` §5. |
| Backend-driven (Vultr) | `DESKTOP_WORLD_DIR` / `DESKTOP_WORLD_URL` world sources and an SSE stream (`GET`/`POST /api/desktop/events`) are documented in `BACKEND.md`. `tests/desktop-world-stream-e2e.mjs` passes 12/12: a POSTed process, mail and file appear live in both shells and survive an OS swap (`screens/final-stream-*.png`). |
| Dependable launch | `node tools/start-desktops.mjs` compares `/api/health` buildId with the files on disk and restarts a stale project server. A real run replaced a stale server, and the new build id matches disk. Guide: `RUNNING.md`. |
| Ready for the rest of the project | `SCENE-AUTHORING.md` (how to add attack scenes on top). The full suite `node --test tests/*.test.mjs` passes 256/256. |
| Orchestrated by 3 claude-bridge Opus 5.5 medium subagents | The workers were mac, win-shell and win-apps. After those finished, integrate, win-finalize, mac-finalize and win-polish2 ran. At most 3 workers ran at once. All used `claude-bridge/claude-opus-5-5:medium`. |

## Live check and final fixes

- Live server: a stale `node server.mjs` from before this work was holding ports 4173 and 4189 and returned 404 for both shells. After a restart, the orchestrator loaded every page in Chromium. The desktop flow (opt-in → sign-in → Windows → macOS toggle) renders: `screens/live-*.png`.
- Cosmetic fixes: Windows desktop icons no longer sit under the training toolbar. The macOS menu-bar text colour now follows wallpaper luminance (`screens/final-cosmetic-*.png`).
- Rerun after these fixes: tests 256/256 and e2e 67/67. The output is appended to `evidence-run.txt`.

## Known limits

- The macOS base is an unlicensed Kimi mirror. It is for private local evaluation only.
- `check/standalone.mjs` failed one check in 1 of 14 worker runs. Four later orchestrator runs passed.
- All checks ran in headless Chromium only, and GPU performance has not been measured.
