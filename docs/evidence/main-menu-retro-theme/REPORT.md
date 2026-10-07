# Main menu retro pixel theme: verification report

Scope: the surface page served at `/` (`ui/abyss/index.html`, packaged renderer). Not touched: Chamber, desktop/training, backend and session logic, `data/`, taxonomy, the evolution gallery and the other ocean prototypes.

## What changed

- **Theme seam:** `ui/abyss/retro-pixel.css` (loaded after the renderer stylesheet) and `ui/abyss/retro-pixel.js` (loaded before the renderer). One art pixel is `--u` CSS pixels (2/3/4/5 by viewport); the WebGL buffer is exactly that size and scaled with nearest-neighbour edges, then passed through a palette and ordered-dither pass (`#gl-px`).
- **Type and chrome:** Jersey 10 (SIL OFL) on its native pixel grid, project-drawn pixel arrows, notched bevelled boxes, hard shadows, stepped transitions. No blur, rounded corners or soft shadows remain on the page.
- **Loader/hero:** banded dithered water, pixel caustics, pixel bait fish and a RetroDiffusion anglerfish, stepped progress bar.
- **3D animals replaced by sprites (acceptance criterion):** `ui/abyss/assets/index-retro.js` is the packaged bundle plus three hook calls (`tools/patch-abyss-sprites.mjs`; the original `index-D8CplD1t.js` is untouched). The renderer still simulates every creature (position, hunting, hover, picking, entry) but never draws its meshes. Each creature is a billboarded sprite: 30 existing RetroDiffusion animation sheets (family × depth, 14 frames) and six single-pose sprites. The schooling fish (bait, hatchet, lantern, deep lantern) are billboarded project-drawn pixel fish; the 3D instanced fish are hidden. Plankton and marine-snow points and the seabed/vent scenery are unchanged.
- **Legend:** twelve pixel sprites replace the 3D thumbnails (per-slug fallback to the original thumbnail if one is missing).
- **Integrity:** `ui/abyss/manifest.json` re-hashed with `tools/refresh-abyss-manifest.mjs`; `tools/scan-safety.mjs` now recognises WOFF fonts as reviewed renderer assets.

## Checks (all run against `node server.mjs` on a private port, headless Chromium)

| Check | Result |
|---|---|
| Console errors / HTTP ≥ 400 on clean load, scroll, panel, legend | 0 / 0 |
| Legend PNG requests | 12 of 12 HTTP 200; 12 of 12 thumbnails decoded |
| Acceptance probe `__retro.report()` (desktop, mobile, deep) | 50 creatures tracked, `visible3dCreatureMeshes` = 0, schooling 3D fish hidden |
| Raw renderer canvas (dither pass off) | sprites only: `final-desktop-raw-canvas-*.png` |
| Navigation in `ui/abyss/index.html` | Sound, Legend, All 50, Chamber (original links only) |
| Served page nav | `server.mjs:557` injects "Creature matrix" at serve time; outside the menu boundary, not changed |
| Nav anchors, sound toggle, keyboard (arrows, Enter, Esc), panel | pass |
| Hover tag, reticle, creature click | pass; click starts "It strikes…" then the existing handoff |
| Reduced motion | CSS animations off, sprites on frame 0, no errors |
| Horizontal overflow at 1440 and 390 | none |
| `node tools/refresh-abyss-manifest.mjs`, `loadAbyssAssets` | 106 entries, integrity verified |
| `node --test --test-concurrency=1 tests/*.test.mjs` | 176 of 176 pass. A default parallel run showed 10 timing failures in `tests/desktop-ui.test.mjs` (training desktop, untouched, out of scope); that file passes alone and serially |
| `node tools/validate-attacks.mjs`, `chamber.html` hash | dataset valid; `chamber.html` byte-identical to baseline |

## Known limitations

- Sprites have 128 px art on a 360×225-class buffer, so on screen they are resampled with nearest sampling; small sprites can shimmer slightly while they move.
- Deep creatures keep the renderer's torch lighting (brightness floor 0.34) but no longer show jaw, arm or strike animation; sheets loop an idle cycle.
- The six single-pose sprites are static (gentle stepped bob only).
- `tools/scan-safety.mjs` still fails repo-wide on unrelated pre-existing findings; its renderer-manifest error list is now empty.
- Attack-entry destination pages (`/ocean-profiles.html`, `/desktop.html`) keep their own styling by design.
