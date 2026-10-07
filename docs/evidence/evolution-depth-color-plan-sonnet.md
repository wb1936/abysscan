# Evolution depth-color plan (6 families × 5 depths from 6 × 3 morphologies)

Read-only design review. No project file was edited, no asset generated, no API called. Numbers below come from a scratch Lab calculation over the existing palette JSON; they are a proposal, not output of a committed tool.

## 1. Recommendation

Add one deterministic offline tool, `tools/apply-evolution-depth-colors.py`. For each of the 18 approved morphology PNGs it remaps the family's nine swatches (3 roles × shadow/base/highlight) to nine depth-adjusted swatches. It leaves alpha and the three neutrals untouched. Output: 30 depth-specific RGBA PNGs (plus 256 px display copies).

| Depth | Source geometry | Transform step `i` |
|---|---|---|
| Sunlight | `base-rich` | 0 (identity) |
| Twilight | `base-rich` | 1 |
| Midnight | `midnight-abyss` | 2 |
| Abyss | `midnight-abyss` | 3 |
| Trench | `trench` | 4 |

This matches `MORPHOLOGY_STAGE_BY_DEPTH` in `backend/ocean-profiles.mjs:12-16`. Sunlight is the identity step, so Sunlight output is pixel-identical to the approved `base-rich` form and keeps each family's own palette. Only Twilight, Abyss and Trench are new colorways relative to their geometry's first use.

Source files:
- 15 files: `ocean-style-prototypes/codex-creature-depth-evolution/variants/{anglerfish,viperfish,siphonophore,isopod-host,cookiecutter}-{base-rich,midnight-abyss,trench}-128.png`, hash `variants[].sha256` in `variant-manifest.json`.
- Squid/octopus (3 files): `revisions/squid-kraken-v1/app-preview/squid-{stage}-128.png`, hash `logicalSha256` in `app-preview-manifest.json`. The `octopus` entries in `variant-manifest.json` are skipped by the loader (`continue`, `ocean-profiles.mjs:125`). The squid palette is `families.octopus` in `palette-profiles.json` (`squid-kraken-v1/palette-profile.json` is a copy).
- Palette: `codex-creature-depth-evolution/palette-profiles.json` (9 swatches per family; neutrals `#17232D`, `#0B1118`, `#E9E3D3`).

Per-pixel rule: if the pixel RGB equals one of the family's nine source swatches, replace it with that swatch's transformed value. Otherwise it must be one of the three neutrals (kept as-is); any other color aborts the run. Do not use thresholds or nearest-color matching. The sources are already exact-indexed (10–12 visible colors). The existing `role_masks[role].shades[shade]` PNGs are used only to verify (see §4), not to drive the remap.

## 2. Numeric rule (per swatch, in CIELAB D65)

Convert each family swatch to Lab, transform, and convert back to sRGB with `round()` and clamp. Parameters per depth index `i`:

| `i` | Depth | `k_i` (primary/secondary L scale) | `w_i` (blue pull) | `c_i` (chroma scale) |
|---|---|---|---|---|
| 0 | Sunlight | 1.000 | 0.00 | 1.00 |
| 1 | Twilight | 0.867 | 0.15 | 1.00 |
| 2 | Midnight | 0.754 | 0.30 | 1.00 |
| 3 | Abyss | 0.667 | 0.45 | 0.85 |
| 4 | Trench | 0.466 | 0.60 | 0.75 |

Formulae, with `P = 18` (L* pivot), `H = 274.4°`, `CT = 20`, `(a_t, b_t) = (CT·cos H, CT·sin H)`:
- Primary and secondary: `L' = P + k_i·(L − P)`, `w = w_i`.
- Tertiary: `L' = L` (k = 1), `w = w_i / 2`. This keeps lures, photophores and suckers as glow accents.
- Chroma/hue: `a' = ((1−w)·a + w·a_t)·c_i`, `b' = ((1−w)·b + w·b_t)·c_i`.

Where the constants come from, in `codex-creature-palette-base/depth-palettes.json`:
- `k_i = sqrt(r_i)`, where `r_i` is the ratio of mean primary/secondary L* at depth `i` to Sunlight: 1, 0.753, 0.569, 0.444, 0.217. The square root damps the compression so the three shade levels stay separated; the full ratio would shrink ΔL to 0.217× at Trench.
- `H = 274.4°` is the circular mean of the Lab hue of the primary and secondary entries for Midnight, Abyss and Trench.
- `P = 18` sits just above the outline (`#17232D`, L* 13.1).

Result checked on all 6 × 5 outputs in the scratch run: no clipping, no swatch collisions (nine distinct colors), and shadow < base < highlight in L* for every role. Minimum shade gap is ≥ 5 L* at every depth (13.0 at Sunlight). Per-family step ΔE76 (average over nine swatches) is 3.5–8.2. Twilight vs Sunlight is 3.8–6.1, a "slightly bluer/darker" step. Abyss vs Midnight is 4.8–7.9, and Trench vs Abyss is 5.8–8.2.

Sample results (shadow / base / highlight per role, primary, secondary, tertiary):
- Octopus Twilight: `#5A3947 #965150 #C67E69 | #22395E #376188 #7999BD | #786133 #BFA34B #EFD07F`.
- Octopus Trench: `#3C3545 #58444F #6F5A5F | #25334B #344861 #52637C | #70624F #B5A47A #E4D1AB`.
- Anglerfish Abyss: `#1F3D4D #325F6F #53828B | #435462 #6A7E89 #979899 | #975F4B #C68F66 #E7C896`.
- Anglerfish Trench: `#223848 #304F5F #466772 | #3A4757 #546471 #72757C | #906255 #BE9173 #E1C9A4`.

Preserving the three shade levels: the transform is monotone per swatch and keeps L order within a role. `tertiary` keeps its luminance, and the shade mask pixel counts never change because pixels are remapped one-to-one. Empty shades (for example anglerfish `base-rich` tertiary shadow/highlight) stay empty.

Preserving identity: the remap starts from each family's own swatches, so hue families stay distinct, for example octopus red mantle plus blue arms against anglerfish teal plus amber lure. Neutrals (outline, mouth/pupil, eye/teeth) are never remapped.

Weak point: cross-family separation shrinks with depth. In the scratch run the minimum primary-base ΔE between families is 10.8 at Sunlight and 3.3 at Trench; the minimum summed three-role ΔE between families is 48.7 at Sunlight and 25.2 at Trench. Silhouettes and tertiary colors carry identity at Trench. If this looks too uniform in review, lower `w_4` (0.60) or raise `c_4` (0.75) before changing anything else.

## 3. Conflict with the existing flat role-color mapping

`codex-creature-palette-base/depth-palettes.json` and `tools/apply-codex-depth-palettes.py` give every family the same three flat colors per depth. That conflicts with the requested design in four ways:
1. **Identity.** One primary/secondary/tertiary set per depth (for example Sunlight primary `#169B93` teal) replaces each family's hues, so the six families would look alike. The tool also asserts exactly `neutrals + 3` colors (6 visible).
2. **Shade levels.** Flat mapping collapses shadow/base/highlight of a role to one color, which is incompatible with the 9-swatch masks and the 10–12 visible colors in the evolution variants.
3. **Not incremental.** Primary hue goes 189° → 287° → 300° → 265° → 279° and secondary jumps 87° → 289° at Twilight. The Sunlight→Twilight step is far larger than "slightly bluer/darker". Tertiary is almost constant light cyan from Twilight onward (L* 78–83), so Midnight/Abyss/Trench change only through primary/secondary.
4. **Sunlight differs from the approved family palette.** The flat Sunlight is not any family's approved colors, so it would contradict "preserve family 3-role palette".

So `depth-palettes.json` is used only as a numeric guide (luminance ratios, target hue), not applied verbatim. Leave `apply-codex-depth-palettes.py` and its legacy 30-variant output (`codex-creature-palette-base/depth-variants/`) untouched. It is a separate, older deliverable.

## 4. Output, route and manifest mapping

Output folder: `ocean-style-prototypes/codex-creature-depth-evolution/depth-colors/{form}-{depth}-{128,256}.png` (`form` = family key, with `squid` for the octopus family, matching `/ocean-morphology/squid/...`). 256 px copies use nearest-neighbour ×2 from the 128 px file, as the existing exports do.

New manifest `depth-colors/depth-color-manifest.json`. One entry per output (30), with `id`, `form`, `depth`, `stage`, `file`, `sha256`, `display_file`, `display_sha256`, `source_file`, `source_sha256`, `palette` (nine transformed hexes), `transform` (`k`, `w`, `c`, `P`, `H`, `CT`), and `alpha: "unchanged"`.

Backend and route (smallest change): keep `morphologyStage`, `morphologyLabel`, `morphologyStatus` as geometry fields. Change `morphologyUrl` and `morphologySha256` to point at the depth-colored PNG, and make `morphologyAssets` hold 30 entries.
- URL: `/ocean-morphology/{form}/{depth}.png` (replaces `/{stage}.png`).
- `loadMorphologyVariants` in `backend/ocean-profiles.mjs` keeps verifying the 18 source PNGs via `readVerifiedMorphology`, then verifies the 30 derived files with the same size/RGBA/hash gate and checks each `source_sha256` against its source.
- `server.mjs:557` route lookup needs no change (it reads `morphologyAssets.get(pathname)`).
- `ui/desktop/ocean-profiles.js:228` regex must change from `(base-rich|midnight-abyss|trench)\.png` to `(sunlight|twilight|midnight|abyss|trench)\.png`. Lines 119 and 201 already use `profile.morphologyUrl`.

`ui/abyss/retro-pixel.js` should not change in this stage. It uses animated 14-frame sheets `/ui/abyss/pixel/creatures/{sheet}-{DEPTH[sev]}-spritesheet.png` (`DEPTH` maps 5→sunlight … 1→trench, `spriteFor` at line 74), a separate RetroDiffusion-derived set. The 128 px stills have no frames, so rewiring would remove animation. I inspected lines 1–130 only. If sheets are later recolored, the same transform function can be applied per frame.

## 5. Validation contract (tool `--check` plus tests)

1. 30 PNG pairs exist: 128×128 and 256×256, color type 6 (RGBA), `bytes[25] === 6`.
2. Geometry: alpha bytes of each output equal its source alpha. All depths sharing a stage have identical alpha (Sunlight = Twilight, Midnight = Abyss).
3. Sunlight output equals its source byte-for-byte in RGB (identity); all pixel colors ⊆ nine transformed swatches ∪ the three neutrals; neutral pixels unchanged.
4. For every role and shade, the set of pixels with that swatch equals the corresponding mask in `variant-manifest.json` (pixel count and position). Squid is checked against its own masks, which I did not inspect.
5. Per output: nine distinct swatches; shadow < base < highlight in L* for each role; gap ≥ 5 L*; min swatch L* ≥ 17 (outline L* is 13.1; scratch minimum is ≈ 18.4).
6. Ladder: mean L* of primary/secondary swatches strictly decreases Sunlight → Trench per family; Twilight is bluer (lower Lab hue distance to 274.4°) than Sunlight; Abyss bluer than Midnight; Trench darkest. Adjacent step mean ΔE76 in 3–9.
7. Cross-family: per depth, summed three-role base ΔE76 between any two families ≥ 24 (scratch minimum 25.2, thin margin).
8. Determinism: two runs produce identical SHA-256 values.
9. Manifest hashes match files; `source_sha256` matches the 18 approved sources.

## 6. Affected files

- New: `tools/apply-evolution-depth-colors.py`, `depth-colors/` outputs and manifest.
- Backend: `backend/ocean-profiles.mjs` (loader, `morphologyUrl`/`morphologySha256`, 30-asset map, matrix-size guards currently 18).
- UI: `ui/desktop/ocean-profiles.js` (regex at line 228; tile labels such as "Shared base · Sunlight / Twilight" still describe geometry and stay).
- Tests: `tests/ocean-profiles.test.mjs` (lines ~56–82: 18 → 30 morphology assets; keep Sunlight/Twilight and Midnight/Abyss same-stage assertions, but replace same-URL assertions with same-`source_sha256`/alpha plus different URL/hash); `tests/browser-integration.test.mjs` (lines ~127–144: map size 18 → 30, same adjustments).
- Docs/evidence to update (not read in full): `ocean-style-prototypes/codex-creature-depth-evolution/README.md`, `index.html`, and `docs/evidence/ocean-profiles-morphology-verification.json`. `docs/ocean-menu-taxonomy.md` may mention the shared-form wording; check it.

## 7. Residual risks

- Numbers are from a scratch calculation; no visual review of rendered sprites has been done. Trench cross-family separation is the main risk (see §2).
- Per-family hexes should be re-derived by the committed tool; rounding and clamp rules must be pinned (Python `round`, float64) for byte determinism.
- Squid masks and `variant-manifest.json` octopus entries were not individually checked against squid pixels.
- `integrity-verification.json` in the evolution folder already records reference-hash mismatches (inputs); that is pre-existing and unrelated.
