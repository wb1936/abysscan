# Current goal scope and evidence crosswalk

The goal objective remains unchanged (`follow user request`). The original art-prototype request is preserved verbatim in [`ocean-style-prototypes/USER-REQUEST.md`](../../ocean-style-prototypes/USER-REQUEST.md); this crosswalk records the retrieved requirements and current evidence for the independent completion audit.

| Requirement | Evidence | Status |
|---|---|---|
| Six 2D/2.5D styles × five 16:9 depths, transparent creature overlays, style switcher; keep separate from evolution gallery | `ocean-style-prototypes/index.html`, `creature-roster.json`, `creature-roster-view.js`, `style-depth-delivery-evidence.json`, `independent-creature-visual-review.json` | Implemented; visual review records 23 pass / 7 concerns and the documented count/contrast caveats. |
| Six families × three morphology forms: shared Base (Sunlight/Twilight), Midnight/Abyss evolution, distinct Trench form; Squid/Kraken replaces Octopus; preserve Octopus originals | `codex-creature-depth-evolution/variant-manifest.json`, `revisions/squid-kraken-v1/`, `docs/evidence/ocean-profiles-morphology-verification.json` | Three-form mapping and Squid/Kraken preview now appear in `/ocean-profiles.html`. Deep art is still candidate-only; the standalone evolution gallery is not yet updated with accepted Squid forms. Twelve deeper-form redraws remain pending the exact Codex-account usage confirmation requested after the action review returned CONFIRM. |
| Retro pixel-art main menu; no old 3D creature meshes; preserve interactions, accessibility and routes; no deployment | `docs/evidence/main-menu-retro-theme/REPORT.md`, `main-menu-retro-theme.json`, desktop/mobile/raw-canvas screenshots | Parent-reviewed: sprite rendering, `visible3dCreatureMeshes=0`, 12/12 legend assets load, and controls/navigation pass. The original Octopus model files remain preserved. |
| Machine-readable 60-scenario list and UI import, preserving evidence status and anchors | `data/ocean-selection.json`, `backend/ocean-profiles.mjs`, `ui/desktop/ocean-profiles.{html,js,css}`, `tests/ocean-profiles.test.mjs`, `tests/browser-integration.test.mjs` | Implemented: 12 per depth, 30 anchors, 30 free picks; 45 sourced, 13 partial, 2 unsupported. Profile matrix shows the three morphology stages. |
| Independently inspect eight matched artwork candidates | `ocean-style-prototypes/codex-creature-refinement/matched-candidate-independent-review.json` | Completed; original Octopus depth sprites are retained for the separate depth viewer, not treated as Squid evolution art. |

## Verification and remaining limits

- `node --test --test-concurrency=1 tests/*.test.mjs`: 253 passed, 0 failed.
- The `/ocean-profiles.html` browser check loaded 30 profiles and 60 scenarios, fetched all 18 unique morphology PNGs as 256×256 RGBA with HTTP 200 and matching SHA-256, and reported zero console errors. Desktop and 390×844 mobile captures are in `.playwright-mcp/` and referenced by the morphology verification JSON.
- The main-menu report records a separate parallel test run with 10 timing failures in untouched training-desktop tests; the serial suite passes.
- No image-generation calls have been made beyond previously reported batches; no purchase, subscription, deployment or publication was made. The 12 deeper-form refresh requests remain unstarted pending the explicit account-usage confirmation.
- Do not claim goal completion until accepted deeper Squid/Kraken and other evolution forms are reviewed, the standalone gallery is updated, and the final screenshot review is complete.
