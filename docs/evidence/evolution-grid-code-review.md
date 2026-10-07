# Evolution grid integration: independent code review

Verdict: **no blockers. Safe to visually verify in Chrome.**
Reviewer: fresh Sonnet 5.5, read-only. No file edited (except this report), nothing generated, no API or demo URL used, no git command run. Not a git repo, so "legacy untouched" rests on file mtimes plus the report, not a diff.

## What I read and ran

- Read: `AGENTS.md`, `evolution-grid-integration.md`, `evolution-depth-color-processing.md`, `evolution-depth-color-qvl.md`, `backend/ocean-profiles.mjs`, `ui/desktop/ocean-profiles.js` (and the status CSS and HTML note), `codex-creature-palette-base/{index.html, evolution-grid.js, evolution-grid-status.json, legacy-archive.js, start-viewer.bat, README.md}`, `codex-creature-depth-evolution/{index.html, README.md}`, `docs/evolution-depth-grid.md`, `tests/evolution-grid.test.mjs`, the relevant parts of `tests/ocean-profiles.test.mjs`, `tests/browser-integration.test.mjs` (by grep) and `server.mjs:617`.
- Own checks (read-only Python): manifest sha256, ids, forms, stages, per-file hashes, PNG colour type and bit depth, gallery palette hexes vs manifest.
- Ran `node --test tests/evolution-grid.test.mjs tests/ocean-profiles.test.mjs`: 14 pass, 0 fail. I did not re-run the full suite, the Python tests, `--check` or the browser tests.

## Checklist results

| Item | Result | Evidence |
|---|---|---|
| 30 ids | PASS | Manifest has 30 unique ids `{family}-{depth}` in family-major order. Grid `FAMILIES × DEPTHS` and backend produce the same 30. |
| Family/depth join | PASS | `buildCells` joins by id and checks `form`, `depth`, `stage`, both filenames and both hashes. A missing entry gives `Missing`, a mismatch gives `Mismatched manifest entry`. No fallback image in either case. |
| `squid` vs Octopus | PASS | Manifest `form` is `squid` for all six squid variants. `palette_family: octopus` appears only on those variants (palette-profile key). No octopus string in any id, file, source id or source file. Grid label `Squid → Kraken`. Backend maps `extortion-destruction` to morphology `squid`. Legacy GIF key `octopus` remains only in the legacy `assetUrl`. |
| Stage mapping | PASS | Sunlight/Twilight → `base-rich`, Midnight/Abyss → `midnight-abyss`, Trench → `trench`. Identical tables in grid JS, backend, test and docs. Manifest agrees (3 stages, 18 sources). Labels Base/Mid/Trench form. |
| Hashes and provenance | PASS | Manifest sha256 `2828e367…bdf51` equals the sidecar's `depth_color_manifest_sha256`. All 48 sources and variants x 2 files hash to the manifest values (my script: 0 bad). Backend checks hash, PNG signature, size and colour type 6 for source-128, variant-128 and variant-256, and checks `source_id` and `source_sha256` against the source entry. |
| Alpha/RGBA validation | PASS, with one gap (N1) | All files are colour type 6, bit depth 8. Binary alpha, alpha = source alpha and 256 = 128 ×2 are asserted in `evolution-grid.test.mjs`. The backend itself checks colour type only. |
| Backend URL consistency | PASS | `/ocean-morphology/{form}/{depth}.png` is the same in the backend, UI regex, `server.mjs:617` (unchanged route, `image/png`, nosniff) and all three test files. |
| Profile UI depth regex | PASS | `^\/ocean-morphology\/[a-z-]+\/(sunlight\|twilight\|midnight\|abyss\|trench)\.png$` accepts `isopod-host` and `squid`. It also requires stage in the three keys and `morphologyStatus === 'candidate'`. |
| 6×5 grid path and labels | PASS | `index.html` is a 6-row `tbody#grid` with 5 depth columns and a row header per family. Cell `<img>` is `../codex-creature-depth-evolution/depth-colors/{id}-256.png`. Cell text is `Depth · Stage form`. 60 download links (256 and 128). The test renders the real script in a stub DOM and compares all 30 image filenames in order. |
| Truthful badges | PASS | `QVL pass` only when the sidecar says pass and its manifest hash equals the SHA-256 of the manifest bytes just fetched. Otherwise `QVL unbound`. `Candidate` is derived from `item.status`. `Animation pending` is on every cell. Summary: `… 0 animations · final promotion pending.` The manifest's own `qvl: pending` is unchanged and explained in the docs. |
| No old animation fallback | PASS | The grid script has no GIF, RetroDiffusion or octopus reference (regex asserted in the test). The page has no `<button>`, `<canvas>`, `<video>` or autoplay. The `#animation-notice` states that the old loops do not match. Legacy loops load only after `<details id="legacy">` opens (`legacy-archive.js`, toggle listener). |
| Legacy files untouched | PASS (by mtime) | `depth-variants.json`, `all-six-palette-bases.zip`, `retrodiffusion-creature-animation/manifest.json`, `all-animations.zip`, `ocean-style-prototypes/index.html` and `browser-verification.json` all have mtimes from 10-06 (before this work). `ui/abyss/pixel/provenance.json` is from 10-07 05:43 (before the integration files at 15:43-15:45). `server.mjs` is 10-07 15:18, which is earlier than the integration files and the report says it was not changed. I cannot prove either without a diff (see N6). |
| Page distinctions | PASS | Grid = 30 recoloured stills. Gallery = 18 morphology sources, links to the grid, says it is the three-form study. The six-style viewer (`ocean-style-prototypes/index.html`) has no reference to the grid (asserted in the test). Gallery palette hexes all appear in the manifest Sunlight palettes (no mismatch). |
| Gallery `root` path | PASS | `../codex-creature-depth-evolution/` resolved from inside the same folder is the same folder, so image URLs are correct. |

## Blockers

None.

## Non-blockers

- **N1. Backend alpha and PNG-format checks are lighter than the report suggests.** `readVerifiedMorphology` checks signature, dimensions and colour type 6 (`bytes[25]`). It does not check bit depth, interlace or alpha values. Hash pinning plus the unit tests cover this today, so it is acceptable. "RGBA validated" in the report means colour type only at runtime.
- **N2. Test title overclaims.** `backend refuses a tampered variant, a tampered source and a wrong manifest hash` has no wrong-manifest-hash case. The backend does not bind to the sidecar hash either (only the grid does). Rename the test or add the case.
- **N3. The grid's QVL badge needs a secure context.** On `http://127.0.0.1` or `localhost` it works. On a LAN IP or `file://` the SHA-256 check is skipped (`unverified`, `QVL unbound`). The result is honest (fails closed). Chrome verification should use `127.0.0.1`/`localhost`, which `start-viewer.bat` does.
- **N4. Stale CSS.** `ocean-profiles.css:113-115` still has `.base`, `.base-preview` and `.refresh-pending` rules that no code can produce now. Dead, harmless.
- **N5. Static claim in the app page.** `ocean-profiles.html:29` says the images "passed the colour review". That is true per the QVL report (8.4), but it is a static string, not tied to any runtime check, and the manifest still says `qvl: pending`. Acceptable wording, but it could drift.
- **N6. Legacy "untouched" is unproven by diff.** No git repo, so I relied on mtimes and the report. `server.mjs` was modified at 15:18 today (before this integration). I read the morphology route and found it correct, but I did not diff the whole file.
- **N7. Dead and stale references in gallery README.** Lines 27-28 point to older evidence files (`visual-review.json`, `ocean-evolution-gallery-live-verification.json`) that I did not confirm exist. They are labelled historical.
- **N8. `start-viewer.bat` opens the browser before the server is listening** (race on slow start). Pre-existing pattern; refresh fixes it.
- **N9. Table width.** The grid table has `min-width:1180px` inside a scroll wrapper, so narrow viewports scroll horizontally by design. Mobile was not checked (the report says so).
- **N10. Colour-review caveats stand** (QVL report): thin Trench cross-family separation, fragile 1 px detail at 128 px, Viperfish Sunlight/Twilight close. These are visual, not code, issues.

## Test coverage assessment

Covered and passing: 30-id join, Squid not Octopus, stage mapping, 18 sources, status and sidecar hash binding, per-file hashes, PNG format, binary alpha, 256 = 128 ×2, `buildCells` missing, mismatch and unbound paths, real grid script in a stub DOM (labels, badges, downloads, integrity, no button, no legacy or Octopus request), page contract (notice, no player, legacy confined, no external URL, six-style viewer separate), gallery sources, backend 30 routes, tampered variant and tampered source. `ocean-profiles.test.mjs` and `browser-integration.test.mjs` cover the 30 URL mapping and HTTP fetch.

Gaps (all minor): no wrong-manifest-hash backend test (N2); no test that the grid shows `Mismatched` for a bad hash string (only filename mismatch is tested); no real-browser or mobile test; `desktops-e2e` was not run (acceptable, desktop shells untouched).

## Safe to visually verify in Chrome?

**Yes.** Serve `ocean-style-prototypes` over `http://127.0.0.1` (not `file://`). Suggested checks: 6 rows × 5 columns, `Squid → Kraken` last row, all 30 images load at 256 px with `SHA-256 verified`, three badges per cell, status line `30 of 30 candidate stills loaded · 30 QVL pass · 0 animations · final promotion pending.`, the pending notice, no Play controls, legacy section collapsed and loading only on open, backdrop selector, then the 3-form gallery (18 cards, Squid, cross-link) and the app `/ocean-profiles.html` (30 cells, `Candidate · depth colour`, dialog image per depth). The app page was only covered by node tests so far.

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Read-only review completed; findings table, blockers (none), non-blockers N1-N10 and Chrome-readiness verdict written to docs/evidence/evolution-grid-code-review.md; targeted node tests 14/14 pass."
    }
  ],
  "changedFiles": [
    "docs/evidence/evolution-grid-code-review.md"
  ],
  "testsAddedOrUpdated": [],
  "commandsRun": [
    {"command": "node --test tests/evolution-grid.test.mjs tests/ocean-profiles.test.mjs", "result": "passed", "summary": "14 pass, 0 fail"},
    {"command": "python read-only manifest/hash/PNG/palette check", "result": "passed", "summary": "30 unique ids, 3 stages, 18 sources, manifest sha matches sidecar, 0 hash or PNG-format failures, gallery palette hexes present in manifest"}
  ],
  "validationOutput": [
    "manifest sha256 2828e36737dba619fe691a62074a550d1a6f7e77ad0a65bc6837dfe6ca7bdf51 matches evolution-grid-status.json",
    "squid form never contains octopus; palette_family octopus only on the 5 squid variants",
    "all legacy file mtimes predate 10-07 15:43 integration edits"
  ],
  "residualRisks": [
    "Legacy untouched is inferred from mtimes and report, not from a diff (no git)",
    "Backend runtime checks colour type only, not alpha or bit depth (hash-pinned, covered by tests)",
    "Full node suite, Python tests, --check, browser tests, desktops-e2e not re-run by this review",
    "App page /ocean-profiles.html and mobile viewport not browser-verified yet",
    "Grid QVL badge and integrity check need a secure context (127.0.0.1/localhost)"
  ],
  "noStagedFiles": true,
  "diffSummary": "Only this review report was written; no source, test, doc or asset changed.",
  "reviewFindings": [
    "no blockers",
    "non-blocker: backend alpha/format validation limited to colour type 6 (ocean-profiles.mjs readVerifiedMorphology)",
    "non-blocker: test title in evolution-grid.test.mjs claims wrong-manifest-hash case that does not exist",
    "non-blocker: stale CSS rules ocean-profiles.css:113-115",
    "safe to visually verify in Chrome on http://127.0.0.1"
  ],
  "manualNotes": "Bash tool blocked cat; used the read tool and python instead. Not a git repo."
}
```
