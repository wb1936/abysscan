# Evolution grid integration (non-paid stage)

Result: the 30 QVL-passed depth variants are wired into the 6×5 grid, the 3-form gallery and the ocean profile catalog. **Animation generation, the animation player and final promotion are still pending.** The overall grid-with-animations goal is not complete. No paid call, secret, dependency, external URL or demo URL was used, and no git command ran.

## Final mapping

| Family key | Display | Depth → stage (all families) |
|---|---|---|
| `anglerfish`, `viperfish`, `siphonophore`, `isopod-host`, `cookiecutter` | same name | Sunlight, Twilight → `base-rich` (Base) |
| `squid` | `Squid → Kraken` (no Octopus asset; manifest `palette_family: octopus` is only the palette-profile key) | Midnight, Abyss → `midnight-abyss` (Mid) |
| | | Trench → `trench` |

- Join key: `{family}-{depth}`, depths `sunlight, twilight, midnight, abyss, trench` → 30 cells, 18 distinct sources.
- Cell image: `depth-colors/{family}-{depth}-256.png`. Backend route: `/ocean-morphology/{form}/{depth}.png` (form = family key; the app's `extortion-destruction` family maps to `squid`).
- Statuses, as recorded and not edited: manifest `status: candidate`, manifest `qvl: pending`. The QVL pass (8.4 vs gate 8.0, `docs/evidence/evolution-depth-color-qvl.md`) is recorded in the new sidecar `evolution-grid-status.json`, bound to manifest sha256 `2828e367…bdf51`. Grid cells show `QVL pass` only while that hash matches (otherwise `QVL unbound`).

## Changed files (my own; no project-wide sweep)

Backend and app UI:
- `backend/ocean-profiles.mjs`: morphology loader now reads `depth-colors/depth-color-manifest.json`. It checks schema, `candidate` status, 18 sources, 30 variants, the family/depth/stage mapping, and sha256 + PNG signature + RGBA for each source (128 px), 128 px output and 256 px output. It serves 30 assets. Profile fields `morphologyStage`, `morphologyLabel`, `morphologyUrl`, `morphologySha256`, `morphologyStatus` are kept (status is now `candidate`). Legacy GIF handling (`/ocean-creatures/…`, `ANIMATION_ROOT`) is untouched. `server.mjs` is unchanged: its existing `morphologyAssets` route already serves the new URLs.
- `ui/desktop/ocean-profiles.js`, `ui/desktop/ocean-profiles.css`, `ui/desktop/ocean-profiles.html`: new URL pattern and `candidate` status, label `Candidate · depth colour`, two copy lines updated.

6×5 grid (`ocean-style-prototypes/codex-creature-palette-base/`):
- `index.html` (rewritten), `evolution-grid.js` (new), `evolution-grid-status.json` (new), `legacy-archive.js` (new; the old page script, moved), `start-viewer.bat` (always serves `ocean-style-prototypes`), `README.md` (top note + file list).
- Each cell: 256 PNG, `Depth · Stage` label, `QVL pass` / `Candidate` / `Animation pending` badges, 256 and 128 download links, and an in-browser SHA-256 integrity result. A visible `Animation playback pending` notice replaces any player. There are no Play controls, canvases or buttons.
- The old flat-palette table, six bases and RetroDiffusion links now sit in `<details id="legacy">` ("superseded, not current"). They load only when the section is opened. No legacy path is referenced outside it except the footer's `depth-variants.json` and other legacy JSON links, labelled Legacy.

3-form gallery (`ocean-style-prototypes/codex-creature-depth-evolution/`):
- `index.html`: shows the 18 `depth-colors/morphology/{form}-{stage}-256.png` sources with 256/128 downloads, Candidate label, Squid → Kraken, no Octopus/native-candidate links. Purpose kept (three forms, separate from the grid and the six-style viewer; a cross-link was added). `README.md`: current-state section replaced.

Docs and tests:
- `docs/evolution-depth-grid.md` (new): per-depth palette table, three stages, 30 variants, 18-loop plan, shipped vs pending.
- `tests/evolution-grid.test.mjs` (new, 10 tests).
- `tests/ocean-profiles.test.mjs`, `tests/browser-integration.test.mjs`: updated from 18 to 30 morphology assets and the per-depth URL mapping.
- This report.

Not touched: `ocean-style-prototypes/index.html`, main menu, `server.mjs`, `depth-color-manifest.json` and all `depth-colors/` assets, legacy `depth-variants/`, `retrodiffusion-creature-animation/` (manifest, GIFs, zip), `ui/abyss/pixel/provenance.json`, desktop shells. I added no legacy-status sidecar for the RD folder: the grid page no longer presents those loops as current, so none was needed.

## Tests and results

| Command | Result |
|---|---|
| `python tools/build-evolution-depth-colors.py --check` | exit 0, `"passed": true`, `"failures": []` |
| `python -m unittest discover -s tests -p "test_evolution_depth_colors.py"` | 28 tests OK |
| `node --test tests/evolution-grid.test.mjs` | 10 pass, 0 fail |
| `node --test tests/*.test.mjs` | 244 pass, 0 fail, 0 skipped |
| `node tools/e2e/desktops-e2e.mjs` | not run: no desktop shell was touched |

`tests/evolution-grid.test.mjs` covers: the 30-cell join and Squid key without Octopus; stage mapping and 18 distinct sources; recorded status values and sidecar hash binding; hashes, 128/256 size, colour type 6, binary alpha, alpha equal to the source, 256 = 128 ×2 for 30 variants and 18 sources; `buildCells` missing/mismatch/unbound handling; the real grid script run in a stub DOM (30 cells, labels, badges, downloads, SHA-256 verified, no button, no legacy/GIF/Octopus request); page contract (pending notice, no player elements, no external URL, legacy confined to `#legacy`, six-style viewer not linked to the grid); gallery's 18 sources; backend 30 routes and hashes with legacy GIFs kept; backend rejecting a tampered variant and a tampered source. The server route is exercised over HTTP by the updated `browser-integration.test.mjs` (30 `/ocean-morphology/…` fetches, content type, size, RGBA, hash).

## Browser checks actually run

Chrome DevTools against a local `python -m http.server` (port 8778), desktop viewport only:
- Grid page: 6 rows, 30 images loaded at 256 px, 0 buttons/canvases, all 30 integrity results `SHA-256 verified`, badges `QVL pass`, `Candidate`, `Animation pending`, status `30 of 30 candidate stills loaded · 30 QVL pass · 0 animations · final promotion pending.`, last row `Squid → Kraken`, no horizontal page overflow. I viewed a full-page screenshot: the five depth columns show the expected darker, bluer progression, and same-stage columns share geometry.
- Legacy: opening `<details id="legacy">` loaded 6 rows, 30 images, 30 legacy RD links, 6 bases.
- Gallery page: 18 cards, 18 images loaded at 256 px, none Octopus, six family headings.

Not run: mobile viewport, keyboard/reduced-motion pass, the live app's `/ocean-profiles.html` in a browser (covered only by node tests), and `node tools/e2e/desktops-e2e.mjs`. The screenshot is not saved to the repo (the tool could not write there).

## Pending (not done)

- Generating the 18 stage loops (6 families × Base/Mid/Trench) and their paid authorisation.
- A reviewed animation manifest and the grid player (the page has no Play controls until then).
- Final integration QA and promotion of the candidate stills; the manifest stays `candidate` / `qvl: pending`.
- Existing app scripted scenes still use the legacy RetroDiffusion GIFs (unchanged). `ui/abyss/pixel/provenance.json` was not reviewed or changed.

## Residual risks

- The QVL pass lives in a sidecar because the manifest was not to be edited; the manifest's own `qvl: pending` therefore still reads as pending. The page and docs explain this.
- The grid's integrity check needs a secure context (`http://127.0.0.1` or `localhost`). Without it, cells show `unverified`. `file://` cannot fetch manifests at all.
- The profile cell label `Candidate · depth colour` and the static HTML note state that the colour review passed; this rests on the QVL report, not on a runtime check in the main app.
- Colour-review caveats stand (Trench cross-family separation thin; fine detail fragile at 128 px; Viperfish Sunlight/Twilight close).
- Another process (not mine) is serving `ocean-style-prototypes` on port 8778; I left it running.

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Backend, app UI, 6x5 grid, 3-form gallery, docs and tests implemented; --check passed, 28 python tests OK, 244 node tests pass; browser checks run on grid, legacy section and gallery; animation/player/promotion explicitly pending."
    }
  ],
  "changedFiles": [
    "backend/ocean-profiles.mjs",
    "ui/desktop/ocean-profiles.js",
    "ui/desktop/ocean-profiles.css",
    "ui/desktop/ocean-profiles.html",
    "ocean-style-prototypes/codex-creature-palette-base/index.html",
    "ocean-style-prototypes/codex-creature-palette-base/evolution-grid.js",
    "ocean-style-prototypes/codex-creature-palette-base/evolution-grid-status.json",
    "ocean-style-prototypes/codex-creature-palette-base/legacy-archive.js",
    "ocean-style-prototypes/codex-creature-palette-base/start-viewer.bat",
    "ocean-style-prototypes/codex-creature-palette-base/README.md",
    "ocean-style-prototypes/codex-creature-depth-evolution/index.html",
    "ocean-style-prototypes/codex-creature-depth-evolution/README.md",
    "docs/evolution-depth-grid.md",
    "docs/evidence/evolution-grid-integration.md",
    "tests/evolution-grid.test.mjs",
    "tests/ocean-profiles.test.mjs",
    "tests/browser-integration.test.mjs"
  ],
  "testsAddedOrUpdated": [
    "tests/evolution-grid.test.mjs",
    "tests/ocean-profiles.test.mjs",
    "tests/browser-integration.test.mjs"
  ],
  "commandsRun": [
    {"command": "python tools/build-evolution-depth-colors.py --check", "result": "passed", "summary": "exit 0, passed true, no failures"},
    {"command": "python -m unittest discover -s tests -p \"test_evolution_depth_colors.py\"", "result": "passed", "summary": "28 tests OK"},
    {"command": "node --test tests/evolution-grid.test.mjs", "result": "passed", "summary": "10 pass, 0 fail"},
    {"command": "node --test tests/*.test.mjs", "result": "passed", "summary": "244 pass, 0 fail"},
    {"command": "node tools/e2e/desktops-e2e.mjs", "result": "not-run", "summary": "desktop shells untouched"}
  ],
  "validationOutput": [
    "browser: 30/30 images at 256 px, 30 SHA-256 verified, 0 buttons/canvases, Squid -> Kraken row, legacy details loads 30 legacy cells, gallery 18/18 images no Octopus",
    "backend rejects tampered variant and tampered source in temp copy"
  ],
  "residualRisks": [
    "Animations, player, paid authorisation and final promotion pending; grid-with-animations goal not complete",
    "Manifest qvl field still reads pending; QVL pass recorded in sidecar bound to manifest hash",
    "Mobile, keyboard, reduced-motion, live /ocean-profiles.html browser pass and desktops-e2e not run",
    "Integrity check needs secure context; file:// unsupported",
    "Colour-review caveats: thin Trench separation, fragile 128 px detail"
  ],
  "noStagedFiles": true,
  "diffSummary": "Rewrote backend morphology loader and UI mapping to the 30 depth variants, rebuilt the 6x5 grid page with a legacy details archive and animation-pending notice, updated the 3-form gallery to 18 normalized sources, added docs, sidecar and a 10-test file; updated two existing tests for 30 assets.",
  "reviewFindings": [
    "no blockers"
  ],
  "manualNotes": "Not a git repo; no git used. Existing 8778 http.server by another process left running. Screenshot not saved to repo (tool path restriction)."
}
```
