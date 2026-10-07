# Evolution depth-color QVL -Image independent review (Sonnet 5.5)

Mode: `$qualverloop -Image`, review-only (stopped after Rate). No code, asset or manifest was edited, nothing was regenerated, no grid or animation was built. Viewing aids were written only to OS temp (`C:/Users/warcr/AppData/Local/Temp/qvl-dc/`); they are not assets.

Scope: offline morphology and depth-color assets only. Octopus: no Octopus asset was opened or used. Squid was reviewed only from `squid-*` files.

## Verdict: ACCEPT (overall 8.4, thin margin on four dimensions)

| Gate item | Result |
|---|---|
| All 30 color variants exist (128 and 256) | **PASS.** 60 PNGs opened and decoded; all RGBA, 128×128 / 256×256. |
| Family identities remain distinct | **PASS.** Six clearly different silhouettes and palettes at every depth. Weakest point: Trench teal-grey trio (see below). |
| Depth ladder visually obvious, not flattening | **PASS.** Sunlight→Trench reads as a clear dark/blue/desaturated descent in all six families. Shadow, base and highlight bands survive at Trench. |
| No alpha or key artifacts | **PASS.** No magenta halo or fringe at 4× on a light background, no haze, no stray specks. |
| Overall > 8.0 | **PASS.** 8.4. |

Nothing fails the gate. The findings below are non-blocking and are not fixed in this review.

## What I inspected

Root: `ocean-style-prototypes/codex-creature-depth-evolution/depth-colors/`

- **Read:** `docs/evidence/evolution-depth-color-processing.md`, `evolution-depth-color-plan-sonnet.md`, `evolution-sonnet-review-iteration-05.md`, and `depth-color-manifest.json` (keys, counts and the `anglerfish-base-rich` source entry and `anglerfish-sunlight` variant entry). The manifest reads `status: candidate`, `morphology: accepted-for-pipeline`, `qvl: pending`, 18 sources and 30 variants. I did **not** recompute the manifest hashes myself; I relied on the processing report's `--check` result for hashes.
- **Viewed as images** (composites I rendered in temp from the real files, with every cell shown):
  - All 30 family/depth cells at 256, 6×5 on a dark ocean background.
  - All 30 cells at 128 native (1×) on the same background.
  - One 5-depth row plus one 3-stage source row per family at 256, for all six families, on a dark background.
  - 4× nearest-neighbour zooms on a light grey background of Siphonophore Trench, Squid Trench, Cookiecutter Midnight, Viperfish Trench, Viperfish Midnight and Anglerfish Trench.
  - A 1× strip of the six Trench cells.
- **Source-stage assets:** the 18 `morphology/{form}-{stage}-256.png` files, viewed as the bottom row of each family sheet (stage geometry reference for the comparisons below).
- **Pixel checks (my own PIL/numpy script):**
  - Every `-256.png` equals the `-128.png` NEAREST ×2, for all 30 cells.
  - Alpha is only {0, 255}, and transparent pixels are (0,0,0,0), for all 30.
  - No opaque pixel in the magenta range (R>180, B>150, G<90) in any cell.
  - Alpha is identical for Sunlight/Twilight and for Midnight/Abyss in every family.
  - Trench alpha differs from Abyss alpha (426–1266 px by family), and Abyss from Twilight (396–1000 px), so the three geometries are real and distinct.

## Color-variant comparison inside each family

Geometry sharing: Sunlight/Twilight use the Base geometry, Midnight/Abyss use the Mid geometry, Trench uses the Trench geometry. All confirmed by identical alpha masks and by eye. Mean opaque RGB (Sunlight, Twilight, Midnight, Abyss, Trench) is from my script. It is a rough check; the report's palette Lab ladder is the formal measure.

| Family | Sunlight→Twilight (same Base shape) | Midnight→Abyss (same Mid shape) | Trench (own shape) | Notes |
|---|---|---|---|---|
| Anglerfish | Teal body slightly bluer/darker; orange lure and spots keep glow. Visible but gentle. | Steel-blue body, lure goes from orange to a paler peach. Distinct from Twilight; Midnight→Abyss is gentle. | Darkest: slate body, tan spines, white teeth stay bright, lure is a pale cream bulb. Strongest Trench of the set. | Mean RGB 64,102,104 → 62,94,99 → 61,85,91 → 63,80,88 → 60,71,80. Best-behaved ladder. |
| Viperfish | **Barely visible.** Same cyan-blue body, slightly deeper. | Mid reads blue with bright cyan photophores. Abyss is a slightly darker, greyer step. | Dark slate with cyan lure and tail glow. Reads deepest. | Mean RGB 53,85,99 → 51,80,94 → 49,81,101 → 54,77,95 → 56,74,90 (Mid geometry adds more bright pixels, so mean RGB is not monotone). The ladder is real in the palette but weakest by eye. |
| Siphonophore | Teal colony, tip bead goes from pale peach to a coral tone. Subtle but present. | Blue-teal; Abyss a little greyer and darker. | Slate-blue body, brown-coral float, peach bead tips. Clearly the darkest and most desaturated body. | Mean RGB goes up at Trench (43,72,80 → 67,78,92) only because the Trench shape is bigger and has many bright bead tips. The body swatches do get darker. See finding 2. |
| Isopod Host Fish | Mint-teal smooth fish → slightly bluer-teal, same shape. | Scaled teal fish; Abyss greyer-blue. | Dark grey-teal scales; teeth stay pale. Obviously deepest. | Mean RGB 65,116,111 → 62,106,105 → 60,94,98 → 63,87,95 → 58,76,86. Very clean. |
| Cookiecutter | Blue-grey with an orange collar → slightly bluer; collar stays warm. | Navy body; Abyss a little darker, collar still warm. | Near-black navy shark with two dorsal fins; collar and ring mouth keep colour. | Mean RGB 84,88,90 → 76,81,86 → 71,77,85 → 68,73,83 → 63,67,77. Clean, monotone. |
| Squid | Red-coral mantle → slightly browner/darker; blue arms and yellow tips are kept. | Dusty maroon with lighter stripes; Abyss darker plum. | Dark aubergine mantle with pale gold fin and tips. Reads deep; blue arms stay legible. | Mean RGB 114,82,79 → 105,78,79 → 97,77,84 → 88,76,85 → 84,77,83. Good. The mantle stays warm, so Squid is the family least at risk of merging with others. |

Sunlight output equals its source stage image (per the report; I confirmed the Base-stage row in each family sheet looks identical to the Sunlight cell). Twilight differs from Sunlight in colour only, with no change in shape.

## Scores (0.0–10.0)

| Dimension | Score | Reasons |
|---|---|---|
| Family identity | **8.8** | Six unmistakable silhouettes. Hue anchors hold at every depth: anglerfish teal plus orange lure and cream teeth, viperfish cyan photophores, siphonophore beaded colony, isopod mint-teal, cookiecutter orange collar and ring mouth, squid red mantle plus blue arms. The weakest overlap is anglerfish, isopod and siphonophore at Trench (all teal-grey), but their shapes separate them at once. |
| Sunlight→Twilight slight blue/dark shift | **8.2** | Correctly slight in 5 of 6. Anglerfish, isopod, cookiecutter, squid and siphonophore read as "same fish, a little deeper". Viperfish is almost indistinguishable at 128 (palette step ΔE76 3.91), which the spec allows but a player may read as a duplicate. |
| Midnight→Abyss next shift | **8.0** | Visibly bluer and darker than Midnight and continuing the same direction. Step size is modest. Viperfish (3.4/4.86) and anglerfish are the quietest pairs. Mid→Abyss is easier to see in isopod and squid. |
| Trench darkest | **8.4** | Every family's Trench is the darkest body palette, and all six read as a deeper creature at a glance. Squid, cookiecutter and anglerfish are the strongest. Siphonophore body is dark but desaturated grey-slate and its mean RGB is brighter than Abyss because of shape (finding 2). |
| Shadow/base/highlight structure preserved | **8.8** | Three tones still read in every cell: Anglerfish fin rays, isopod scale rows, squid stripes and sucker rows, viperfish photophore dots, cookiecutter belly and back split. Outlines, mouths and teeth keep their separation. No flattening at Trench; the dimmest case is Siphonophore Trench, whose teeth/stem texture is weak but still present. |
| Pixel craft | **8.3** | Hard-edged indexed palette, 1-px outlines, no anti-alias blur, no dither noise introduced by the colour pass. The recolour is a clean one-to-one swatch map. Craft differences come from the sources (Base is chunky; Mid and Trench are finer-pitched), not from this step. Cookiecutter Mid is a bit chunky next to Trench. |
| Silhouette continuity | **8.4** | Alpha is exactly shared inside the Base pair and the Mid pair. Across stages the pose, facing and footprint hold for anglerfish, viperfish, isopod, cookiecutter and squid. Siphonophore Trench is the biggest jump: a fatter, stubbier colony with a large float versus the long thin Base/Mid strand. It reads as growth, not another species. |
| 128 px readability | **8.0** | All 30 read at 1×. At Trench, anglerfish, isopod, cookiecutter and squid read cleanly. Viperfish lure, barbels and tail glow are 1-px and shimmer at 128. Siphonophore Trench loses zooid faces and stem texture; squid scars and sucker rings turn to speckle. These details carry no identity, so the gate holds, but the margin is thin. |
| Alpha/key artifact freedom | **9.5** | No halo, fringe, pink pixel, haze or speck on a light background at 4×. Alpha is binary and the transparent RGB is zero in all 30. The six keyed/thresholded sources (Siphonophore, Squid, Cookiecutter, Anglerfish, Viperfish ×2) look clean. |
| **Overall** | **8.4** | Mean of the nine dimensions is 8.5; I took 8.4 because the depth steps and 128 readability sit near the 8.0 gate and Siphonophore Trench is the weakest cell. |

## Findings (all non-blocking; no failures against the gate)

1. **Viperfish Sunlight vs Twilight, and Midnight vs Abyss, are very close** at 128. Viperfish is also the thinnest line (1-px detail). Smallest fix, if a reviewer wants a more obvious ladder: raise `w_1`/`w_3` or lower `k_1`/`k_3` for the viperfish palette only. Do not change geometry. A family-specific tweak is optional; the global ladder is correct.
2. **Siphonophore Trench** is the weakest cell. Body swatches are close to its outline tone (the processing report measures about 5 L* between darkest swatch and outline), and mean pixel brightness exceeds Abyss because the bigger shape carries many light beads and a bright float. At 128 the zooid faces vanish. Smallest fix if wanted: raise `c_4`, or brighten only the Siphonophore Trench shadow swatch by a few L* for a clearer outline gap. The current cell does read as "deepest body colour", so the gate stands.
3. **Trench cross-family colour overlap.** Anglerfish, isopod and siphonophore Trench share a teal-grey body tone (palette min primary ΔE76 3.33 per the report). Shape and tertiary colour (cream lure, pale teeth, coral float) separate them. Smallest fix if needed: lower `w_4` (0.60) or raise `c_4` (0.75) as the plan says. No change is needed to pass.
4. **Pixel pitch mismatch between stages** (chunky Base vs finer Mid/Trench) is inherited from the accepted sources, so a Twilight→Midnight step shows both a colour and a pitch change. It is not a colour-pass bug. The grid and animation must treat the Base pair, Mid pair and Trench as three distinct looks.
5. **Fine detail at 128** (viperfish lure/barbels/tail glow, squid scars and suckers, siphonophore teeth) is fragile. Do not let these details carry meaning in the grid or animation.
6. **Not re-verified by me:** manifest and file hashes, the Lab ladder numbers, the 28 unit tests and the `--check` run. I accepted the processing report for those. My own checks covered only the pixel facts and the images listed above.

## Residual risks

- This is one reviewer's visual score. Four dimensions sit at 8.0–8.4, so another reviewer could land near 8.0 on 128 readability or the Midnight→Abyss step.
- I judged the images on a dark ocean background and on light grey. I did not judge them on the real menu or grid background, which may change how obvious the small Sunlight→Twilight step looks.
- Status stays `candidate`. This review does not promote any asset and does not change the manifest.

## Pending, not done, not shipped, not reviewed

- **6×5 grid:** not built. It must later use these 30 variants, with the 18 stage loops (6 families × Base/Mid/Trench). The 18 stage loops, any animation and the grid implementation remain **pending**. Nothing in this review covers them.
- No backend, UI, gallery or main-menu asset was wired to these variants. This review covers only the offline morphology and depth-color PNGs.
