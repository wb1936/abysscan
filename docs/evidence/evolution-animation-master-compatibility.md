# Evolution gallery Base form vs existing RetroDiffusion family-loop masters

Read-only visual compatibility check (advisory; parent decides). No files edited, no generation, no API calls, no secrets read. Scratch montages and metrics were written only to the OS temp directory.

## Verdict

**Under the stated rule (reuse only if movement and silhouette fit the exact current Base sprite): all five existing masters are `NEW LOOP`.** None of them animates the sprite shown on the gallery Base card. They animate a different, earlier sprite of the same species.

- **Source lineage differs.** The gallery Base cards come from `codex-creature-palette-base/*-base-native.png` (role-mask recolors, per `codex-creature-depth-evolution/README.md`). The RD masters were generated from `codex-creature-refinement/exports/*-sunlight-128.png` (`retrodiffusion-creature-animation/plan.json`).
- **Not pixel-identical.** The `*-sunlight-still.png` inputs are the RD source frames at 128 px. Their silhouettes only partly overlap the gallery Base. GIF frame 0 is not byte-identical to the still, so RD redrew it.
- **Palette differs.** The gallery Base uses stepped role colors (`palette-profiles.json`: dark teal/slate with a warm tertiary accent). The RD masters are bright teal with cream underside and highlights.
- **Recolor does not fix it.** Recoloring cannot reconcile the anatomy differences below. Playing a master on a Base card would visibly swap the creature's design when the animation starts.

## Comparison table

Silhouette overlap (IoU) is computed on alpha masks. RD still is nearest-neighbour upscaled to 256. "Raw" is same-canvas overlap. "Fit" is tight bounding-box crop, rescaled to a common square, so it forgives size and offset but not shape or pose.

| Family | Existing native master | Silhouette and anatomy comparison (gallery Base `-base-rich-256` vs RD still and 8-frame sheet) | IoU raw / fit | Score (0–10) | Confidence |
|---|---|---|---|---:|---|
| Anglerfish | **NEW LOOP** | Different pose and anatomy. Gallery: slim head tapering to a long thin lure stalk that arcs up-left to a small **orange** bulb. Eye is a white-ringed pupil. There is an orange dorsal tick. The grey **fan tail** is a rigid scalloped shell, and the pectoral and pelvic fins are blocky grey plates. RD: rounder, bulkier head with a **concentric-ring gill or operculum disc**. The lure rises steeply to a cream bulb. A cream chin and belly bulge sits under a purple-red mouth. The tail has multiple frilled yellow-tipped fin rays, and the fins are fanned and cream-tipped. The mouth, lure, eye, belly and tail all differ, and teal-cream vs teal-slate-orange changes the overall color read. | 0.76 / 0.78 | 4 | High |
| Viperfish | **NEW LOOP** (closest of the long fish; see notes) | Same species and facing, left-facing slender dart. Gallery: slate-blue flank with white-ringed eye, dark pectoral fin, a tall spiny dorsal and slate forked tail. RD: teal back, a **cream belly stripe**, a **mid-flank pelvic or pectoral fin that rotates**, and a sparse cream photophore row. The RD eye is olive and lacks the white ring, and the jaw **closes in several poses**, so teeth disappear. Gallery teeth stay prominent. The motion is a gentle undulation that fits, but the sprite is not the same art. | 0.88 / 0.88 | 6 | Medium |
| Siphonophore | **NEW LOOP** | Largest anatomy mismatch. Gallery: a diagonal purple stem carrying about 7 discrete **dark-teal zooids that read like small squid or fish figures**. Each has a head, eye dot and tentacle arms with orange tips, and the float is a peach orb. RD: a thin teal stem with **pale bell zooids and yellow-cream hanging filaments** that wave. The float is pale mint. Stem width, bell vs figure zooids, filament type, palette and apparent length all differ. Stem angle and extent are similar, but the repeating-unit silhouette is not. | 0.71 / 0.73 | 3 | High |
| Isopod host fish | **NEW LOOP** (borderline; closest body match) | Body silhouette is nearly the same plump left-facing round fish with a forked tail (best IoU). Mismatch is in the face and color. Gallery: banded green-over-grey flat color blocks, a white-ringed eye, an **open toothed jaw containing a brown segmented parasite**, a dark pelvic fin and a slate tail. RD: smooth teal-to-cream gradient with a tiny pale eye, a small tan **grille-like parasite grid** in a dark mouth, and an outlined pale pectoral fin. Motion is gentle bobbing, which would fit the body. The mouth, parasite, eye, fins and shading differ, so these are different sprites. | 0.92 / 0.93 | 6 | Medium |
| Cookiecutter shark | **NEW LOOP** | Same cigar body and diagonal down-right pose. Gallery: slate-grey flank over a tan underside. The head is turned to a **round orange-red circular mouth** with a white-ringed eye. The collar is a **magenta-red band**. The tail has a dark lower lobe. RD: teal flank with cream belly and gold speckles. The head carries a **cream circular mouth ring**, a dark eye and a **black-teal collar**. The body is a little deeper, and dorsal and pectoral fins are cream-tipped. Mouth, collar color and fin geometry differ, so this reads as a different shark. | 0.90 / 0.90 | 5 | Medium |
| Squid | **NEW LOOP** (no master exists) | No Squid native loop, GIF, spritesheet, still reference or job exists under `retrodiffusion-creature-animation/`. Searching that tree for "squid" returns nothing. The six native GIFs there are anglerfish, cookiecutter, isopod-host, octopus, siphonophore and viperfish. The Squid line has only stills and previews under `revisions/squid-kraken-v1/` (`squid-base-native.png`, `-rich-128/256.png` and deep forms). The Squid Base is an elongated red-brown torpedo mantle with olive-yellow terminal fins, one eye, a short ruffle of **blue arm tips**, and two long yellow-tipped tentacles. It is diagonal, head down-left, with a transparent background. The Octopus master has a rounded mantle with eight spread arms. It differs in silhouette, anatomy and motion, so **do not substitute it**. | n/a | 0 | High |

### Notes behind the scores

- **Scores 6 and above** mean "close body outline, wrong surface detail". They are not "reusable".
- **Frame-to-frame motion in the masters is genuine but small.** Roughly 2–10% of pixels change per frame vs frame 0, over eight poses at 150 ms. They are gentle idle loops, so no pose is extreme enough to explain the mismatch. The mismatch is the sprite itself.
- **Squid transparency.** The Squid Base PNG is RGBA with a transparent background (corner pixel alpha 0). Any white seen in some viewers is the viewer background.
- **Game playback in the existing system** is forward 0..7 then reverse 6..1, with one clip-wide fit into 96×96 (see `retrodiffusion-creature-animation/README.md`). The same convention would apply to new Base loops.

## Counts

| Scenario | New Base loops | Deep-stage loops | Total new native loops |
|---|---:|---:|---:|
| **Strict rule (recommended by this check):** all five masters rejected, Squid has none | **6** (anglerfish, viperfish, siphonophore, isopod-host, cookiecutter, squid) | 12 (6 families × Midnight/Abyss and Trench; Twilight and Abyss are recolors) | **18** |
| **If reuse is accepted** for the five existing masters | **1** (Squid only) | 12 (counted separately) | **13** |

The 12 deep-stage loops are counted separately and are unaffected by the Base decision.

## Options for the parent

1. **Strict (6 new Base loops).** Generate Base loops from the exact `variants/*-base-rich` sprites. Squid Base loop is required in every option.
2. **Accept reuse for the five (1 new Base loop).** The user must accept that the animated Base differs from the static Base card. Least-bad candidates would be isopod-host and viperfish, then cookiecutter. Siphonophore and anglerfish would look most wrong.
3. **Re-skin the gallery Base cards** to the RD `*-sunlight-still.png` art so animation and still match (also 1 new Base loop). This changes the shipped Base art. Midnight/Abyss and Trench forms were generated from the `palette-base` lineage and would then drift from their Base. This was not checked further.

## Residual risks and limits

- Judgments are from my direct view of the PNGs and GIF frame sheets and from simple alpha-overlap metrics. Scores are subjective art-fit judgments, not a standard.
- I viewed the gallery Base in the `-256` palette-derivative exports as shown on the cards. I did not open `codex-creature-palette-base/*-base-native.png` at native resolution.
- I did not check browser rendering of `index.html`. I used it and `palette-profiles.json` for stage and role context only (Sunlight + Twilight = shared Base; Midnight + Abyss = shared evolved form; Trench = advanced form).
- The `NEW LOOP` call for viperfish and isopod-host is borderline; a more lenient reviewer could call them reusable, but under the stated "exact current Base sprite" test they fail on eye, fins, mouth and shading.

## Evidence inspected

- `ocean-style-prototypes/codex-creature-depth-evolution/variants/{anglerfish,viperfish,siphonophore,isopod-host,cookiecutter}-base-rich-256.png`
- `ocean-style-prototypes/retrodiffusion-creature-animation/inputs/{family}-sunlight-still.png` and `images/motion-{family}-01.gif` (8 frames each, 128×128, 150 ms)
- `ocean-style-prototypes/retrodiffusion-creature-animation/review/{family}-native-frames.png`
- `ocean-style-prototypes/codex-creature-depth-evolution/revisions/squid-kraken-v1/app-preview/squid-base-rich-256.png`
- `codex-creature-depth-evolution/index.html`, `palette-profiles.json`, `README.md`, `visual-review.json`
- `retrodiffusion-creature-animation/plan.json`, `README.md`
