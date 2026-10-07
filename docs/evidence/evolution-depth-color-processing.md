# Evolution depth-color processing (morphology normalization + five-depth color)

Result: 18 morphology sources and 30 family/depth variants built offline, deterministic, hash-complete. All outputs are **candidates**. Morphology is `accepted-for-pipeline`; every variant is `qvl: pending`. Nothing was promoted, wired into the backend/UI/gallery/grid, or animated.

No provider/API call, no secrets read, no art generated, no main-menu/animation asset touched, nothing published.

## Changed files

New tool and tests:
- `tools/build-evolution-depth-colors.py` (`--build`, `--check`, `--dir`)
- `tests/test_evolution_depth_colors.py` (28 tests)

New outputs, all under `ocean-style-prototypes/codex-creature-depth-evolution/depth-colors/` (97 files):
- `morphology/{form}-{stage}-128.png` and `-256.png` (18 × 2)
- `{form}-{depth}-128.png` and `-256.png` (30 × 2)
- `depth-color-manifest.json` (sha256 `2828e36737dba619fe691a62074a550d1a6f7e77ad0a65bc6837dfe6ca7bdf51`)

New evidence: this file. Tool sha256 `7d76b1742cfa…`, test sha256 `af7fe3dbdc4e…`.

**Dependency revision (parent guidance):** the first version used NumPy, which is not a declared dependency of this repo (no requirements file; no other project file imports it). The tool and tests were rewritten to Python standard library + Pillow only (labelling is a small run-length union-find over `re` runs). Parity proof: all 96 PNGs built by the rewrite are byte-identical to the NumPy build; only the manifest changed (the `numpy` entry left `tool_versions`). Because the tool never overwrites, I removed my own earlier 97 output files (enumerated and hash-verified as exactly that build, one by one) and re-ran `--build`. Nothing else was deleted.

Not touched (hash-verified by `--check`): the 18 origin sources, `variants/`, `masks/`, `revisions/`, `variant-manifest.json`, `palette-profiles.json`, and the 60 legacy `codex-creature-palette-base/depth-variants/` files against `depth-variants.json`. The build refuses to overwrite: `depth-colors/` did not exist beforehand, and a second `--build` aborts on the first existing path.

## Commands and results

| Command | Result |
|---|---|
| `python tools/build-evolution-depth-colors.py --build` | passed: 96 PNGs + manifest written |
| `python tools/build-evolution-depth-colors.py --check` | passed: 16/16 checks, no failures |
| `python tools/build-evolution-depth-colors.py --build` (again) | refused: "Output exists; not overwriting" |
| `python -m unittest discover -s tests -p "test_evolution_depth_colors.py"` | passed: 28 tests OK, 0 skipped (includes a test that the tool and tests import only stdlib + Pillow) |
| `python -m unittest discover -s tests -p "test_retrodiffusion*.py"` | passed: 10 tests OK |
| `node --test tests/*.test.mjs` | passed: 234 pass, 0 fail (count grew by 1 since the first run from unrelated concurrent work; includes `tests/ocean-profiles.test.mjs`, still expecting 18 backend assets) |
| `node tools/e2e/desktops-e2e.mjs` | **not run**: desktop/simulation shells were not touched; AGENTS.md requires it only after rebuilding the desktops |

## How it works

Sources:
- 12 unchanged forms are read from `variants/*-128.png` (hash from `variant-manifest.json`) and squid Base/Mid from `revisions/squid-kraken-v1/app-preview/` (hash from `app-preview-manifest.json`). They are re-saved byte-identically as PNG and not altered. No octopus asset is read.
- 6 round-5 replacements are hash-pinned in the tool. The viperfish Trench source is the `evolution-iteration-02` file, not the stray `squid-kraken-v1/viperfish-trench-v2-native.png`.

Normalization of the 6 replacements:
- RGB near-magenta (Siphonophore v4, Cookiecutter Mid v3, Squid Trench v5): global tolerance key, key distance = Euclidean RGB distance to #FF00FF over the whole image, opaque at distance ≥ 120. No flood fill. Then largest 8-connected component only. Edge-band despill (soft matte ramp 60..180, linear unmix) only on kept pixels within 2 px of a transparent pixel. Interior pinkish pixels are not modified.
- RGBA (Anglerfish Trench v2, Viperfish Mid/Trench v2): alpha ≥ 128 → 255, else 0 (haze removed), RGB kept as-is, largest component kept.
- Fit: crop to opaque bbox, premultiplied LANCZOS to a 96 px long side, centre on 128×128, alpha threshold ≥ 128, nearest-of-12 palette index (9 role swatches + 3 neutrals from `palette-profiles.json`; squid = `families.octopus`, verified equal to `squid-kraken-v1/palette-profile.json`).
- 256 px = PIL NEAREST ×2 of the 128 (also checked equal to `np.repeat`).

Depth transform: CIELAB D65, float64, `P=18`, `H=274.4°`, `CT=20`, per-depth `k/w/c` exactly as in `evolution-depth-color-plan-sonnet.md` §2 (tertiary: `k=1`, `w/2`). Python `round()`, clamp to 0..255, linear clamp to [0,1] before companding. The remap only touches exact indexed source swatches; neutrals pass through; any other opaque colour aborts. Matrices, white point and constants are recorded in the manifest `colour_math`.

## Key facts for the 6 replacements (T = 120)

| Source | Method | Retained px (native) | Discarded components | Enclosed pockets (px) | Soft edge / despilled / protected interior | Fit size | Mean index error |
|---|---|---|---|---|---|---|---|
| Siphonophore Trench v4 | key | 284,987 | 1 (51 px speck, inside a pocket) | 25 (7,712) | 4,224 / 4,117 / 107 | 69×96 | 31.7 |
| Cookiecutter Mid v3 | key | 207,898 | none | 0 | 556 / 556 / 0 | 96×41 | 21.3 |
| Squid Trench v5 | key | 317,664 | 1 (1 px) | 3 (65) | 1,282 / 1,265 / 17 | 96×55 | 26.0 |
| Anglerfish Trench v2 | alpha | 572,577 | none | 0 | haze 28,694 px | 96×88 | 21.3 |
| Viperfish Mid v2 | alpha | 205,208 | none | 1 | haze 23,020 px | 96×46 | 22.6 |
| Viperfish Trench v2 | alpha | 236,286 | none | 1 | haze 47,160 px | 96×50 | 24.8 |

All six use all 12 palette entries and have exactly one component at 128. The Siphonophore pocket count (25) and the Squid count (3) match the round-5 QVL report. Minimum foreground key distance is 120.004–120.108, so no foreground pixel sits on the tolerance edge.

## Verified (machine checks, all passing)

- 18 source forms, 30 unique family-depth ids; 96 PNGs, exact file set (no extras).
- Every PNG: colour type 6 (byte 25 = 6), 128×128 or 256×256, alpha ⊆ {0, 255}, transparent pixels (0,0,0,0).
- Margins: all 18 sources and all 30 variants ≥ 16 px at 128 (≥ 32 px at 256); long side ≤ 96; one 8-connected component each.
- Alpha of each variant equals its source stage alpha; Sunlight = Twilight and Midnight = Abyss alpha and source; Sunlight is RGB-identical to its source (Sunlight files have the same sha256 as their morphology files).
- Palette membership: every variant uses only its 9 transformed swatches + 3 unchanged neutrals; per-swatch pixel positions map one to one; neutrals unchanged; 9 distinct swatches, no collision with neutrals; no linear clipping.
- Role shade order shadow < base < highlight everywhere; minimum gap 7.29 L* (limit 5); minimum swatch L* 18.51 (limit 17); minimum swatch/neutral ΔE76 4.03 (limit 3.5).
- Luminance ladder (mean L* of primary+secondary swatches, Sunlight → Trench), strictly decreasing for all families: anglerfish 56.71 → 36.05; viperfish 47.76 → 31.90; siphonophore 46.73 → 31.34; isopod-host 58.77 → 37.04; cookiecutter 51.66 → 33.72; squid 46.58 → 31.29. Twilight and Abyss are bluer than Sunlight and Midnight.
- Adjacent-step mean ΔE76, all within [3, 9]: anglerfish 6.2/5.48/7.4/8.21; viperfish 3.91/3.4/4.86/5.78; siphonophore 4.54/4.33/6.21/6.6; isopod-host 5.98/5.31/6.02/7.46; cookiecutter 5.23/4.53/5.78/6.86; squid 5.49/5.39/7.81/7.35.
- Family separation (min over family pairs, summed three-role base ΔE76): Sunlight 48.72, Twilight 43.17, Midnight 38.71, Abyss 31.48, Trench 25.15 (limit 24). Min primary-base ΔE76: 10.82 / 8.96 / 7.51 / 5.07 / 3.33.
- Squid sources and variants never equal any of 9 octopus assets (`variants/octopus-*-128.png`, indexed, legacy depth-variants).
- Determinism: a second build into a fresh temp dir gives identical sha256 for all 97 files; `--check` recomputes everything from pinned inputs and compares pixels and manifest to disk. A flipped byte makes `--check` exit 1; a missing directory makes it exit 1.
- Manifest: 18 sources + 30 variants, with source/output/display/alpha hashes, transformed palettes, key/fit reports, `status: candidate`, `qvl: pending`; no "approved"/"final" wording (checked).

Tests cover (synthetic, offline): run-based labelling against a flood-fill reference; noisy near-magenta field with enclosed pockets keyed without flood fill; stray speck dropped and reported; dark outline and a pink interior detail (key distance ≈ 140) protected from the key; key tolerance boundary at 119/121; edge unmix moves a soft pixel toward the creature colour; alpha 254/128 kept, 127 and 1..15 haze dropped, alpha binary, RGB under haze not kept; thin native margins fitted to ≥ 16 px; recolor aborts on an off-palette colour and keeps neutrals and alpha; Sunlight round-trips all 54 swatches; three golden palettes from the plan.

## Findings and deviations

1. **Plan sample is 1 LSB off.** The plan lists Anglerfish Trench secondary highlight `#72757C`. The documented constants give blue 124.54, which rounds to `#72757D`. Three of the four plan sample palettes (Squid Twilight, Squid Trench, Anglerfish Abyss) reproduce exactly. Neither alternative matrices nor unrounded `sqrt(r)` k-values change this. The tool follows the documented formula; the test records `#72757D`. The scout note that it "reproduces exactly" was not correct for this one swatch.
2. **The despill matte is a heuristic.** The fixed 60..180 ramp does not equal true coverage. It moves soft edge pixels toward the creature colour but does not recover them exactly. The final nearest-palette snap, plus the 1254 → 96 px downsample (about 10 native px per logical pixel), is what removes pink. Visual inspection at 4× on a light grey background found no magenta halo on any of the 6 sources.
3. Squid Trench v5 loses one isolated 1 px native component; Siphonophore loses the 51 px speck. Both are far below the 100 px per-source limit.
4. No NumPy or SciPy: the tool and tests use only the standard library and Pillow. No new dependency.
5. The tool added no review/contact-sheet files to the repo. Review sheets were rendered to OS temp only.

## Remaining visual risks (the QVL review must still judge these)

- Candidate/final status is unchanged: the colour result is a candidate until an independent QVL passes. I viewed contact sheets (6×3 morphology, 6×5 depth) and 4× zooms myself; that is not the independent review.
- Trench cross-family separation is thin (min primary-base ΔE76 3.33; summed 25.15). Families rely on silhouette and the tertiary colour at Trench. If review rejects it, adjust `w_4` (0.60) or `c_4` (0.75) only.
- Siphonophore Trench: the darkest swatch L* is about 18.5 against outline L* 13.1, so outline/shadow separation is about 5 L*; at 128 the teeth and stem texture collapse. Role assignment is by nearest RGB (57% within ΔRGB 30 per the round-5 review), so a float/zooid misassignment would inherit into all depths. This was not rated by an independent reviewer.
- Squid Trench v5: scars and sucker rings are 1 px lines at 128 and may alias; the mantle is brighter than Mid, so Trench relies on the colour pass to read deeper.
- Viperfish Mid/Trench: 1 px lure and barbel lines and tail-glow fringe are fragile after haze removal at 128.
- Cookiecutter Mid v3: its pitch can look chunkier than its neighbours at fit scale; the fallback per the round-5 review is the current Mid.
- Isopod-host Sunlight: secondary highlight vs `eye_teeth` ΔE76 4.03 (existing palette behaviour, guarded at ≥ 3.5); teeth and belly look similar.
- PNG file hashes depend on Pillow/zlib. Determinism was verified on one machine (Python 3.11.4, Pillow 12.2.0); `--check` compares decoded pixels and the manifest, not only file bytes. LANCZOS output can differ across Pillow versions.
- Not done by design: backend, desktop profile UI, evolution gallery, 6×5 grid, legacy status, animation. They follow the colour QVL and the animation-cost decision.

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Tool built (stdlib + Pillow only); 18 sources + 30 variants (96 PNGs + manifest) generated; --check 16/16 passed; 28 new tests passed; 234 node tests passed; findings and residual risks listed in this file."
    }
  ],
  "changedFiles": [
    "tools/build-evolution-depth-colors.py",
    "tests/test_evolution_depth_colors.py",
    "ocean-style-prototypes/codex-creature-depth-evolution/depth-colors/ (97 new files)",
    "docs/evidence/evolution-depth-color-processing.md"
  ],
  "testsAddedOrUpdated": [
    "tests/test_evolution_depth_colors.py"
  ],
  "commandsRun": [
    {"command": "python tools/build-evolution-depth-colors.py --build", "result": "passed", "summary": "96 PNGs + manifest written; second run refuses to overwrite"},
    {"command": "python tools/build-evolution-depth-colors.py --check", "result": "passed", "summary": "16/16 checks, no failures"},
    {"command": "python -m unittest discover -s tests -p \"test_evolution_depth_colors.py\"", "result": "passed", "summary": "28 tests OK, 0 skipped"},
    {"command": "python -m unittest discover -s tests -p \"test_retrodiffusion*.py\"", "result": "passed", "summary": "10 tests OK"},
    {"command": "node --test tests/*.test.mjs", "result": "passed", "summary": "234 pass, 0 fail"},
    {"command": "node tools/e2e/desktops-e2e.mjs", "result": "not-run", "summary": "desktop shells not touched; not required for this slice"}
  ],
  "validationOutput": [
    "counts: 18 sources, 30 variants, 96 PNGs, 1 manifest",
    "all PNG color type 6; margins >=16 px at 128 (>=32 at 256); alpha binary and equal to source; Sunlight identical to source",
    "min shade gap 7.29 L*; min swatch L* 18.51; strict luminance ladder; adjacent dE 3.4-8.21; min family separation 25.15 at Trench",
    "key pockets Siphonophore 25, Squid 3, Cookiecutter 0; removed components 51 px / 1 px / 0 px",
    "two builds give identical sha256 for all 97 files"
  ],
  "residualRisks": [
    "Independent QVL not run; all outputs remain candidates",
    "Trench cross-family separation thin (min primary dE 3.33)",
    "Siphonophore role assignment by nearest RGB and weak outline/shadow gap at Trench",
    "Fine details (viperfish lures, squid scars/suckers, siphonophore teeth) fragile at 128",
    "Plan golden #72757C differs by 1 LSB from documented-formula result #72757D",
    "PNG byte hashes depend on Pillow/zlib versions",
    "desktops-e2e not run (desktop shells untouched)"
  ],
  "noStagedFiles": true,
  "diffSummary": "Added one Python tool, one unittest file, 97 new files under depth-colors/, and this evidence file; no existing file modified.",
  "reviewFindings": [
    "no blockers",
    "plan sample hex #72757C is 1 LSB off the documented formula output (#72757D)",
    "despill matte is heuristic; no halo seen visually on 6 keyed/thresholded sources"
  ],
  "manualNotes": "Project is not a git repository, so staged-file checks do not apply. Review sheets were written to OS temp only and are not assets."
}
```
