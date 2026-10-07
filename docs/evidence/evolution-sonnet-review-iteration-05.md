# Evolution iteration 05: QVL -Image independent review (Sonnet 5.5)

Mode: `$qualverloop -Image`, review-only (stopped after Rate). No image generated or edited, no provider call, nothing keyed, recoloured or copied into the project. Only OS-temp viewing aids were written (`C:/Users/warcr/AppData/Local/Temp/qvl5/`); they are in-memory resizes of keyed copies and are not assets. Octopus: no Octopus asset was opened, viewed or used. (A glob over `variants/*-256.png` also listed and hashed the three `octopus-*` files; none was opened as an image.)

## Verdict

| Item | Result |
|---|---|
| **Morphology gate** (every line valid, every replacement >8.0) | **PASS, thin.** All six lines are valid. All six replacements score 8.1 to 8.3. |
| Squid pose gate (Base/Mid left-facing horizontal) | **PASS, strong.** v5 is left-facing and horizontal-ish. Principal-axis angle 21° against Base 24° and Mid 22°. |
| Siphonophore identity gate (Mid diagonal lean + bulb float) | **PASS, with a drift note.** Axis 121° against Base 123° and Mid 125°. Float is a scalloped bulb, about 26% of sprite width. The colony is stubbier and has fewer, larger zooids than Mid. |
| Exact morphology rejects | **None.** No candidate in this set fails on art. Superseded and not to be used: Siphonophore Trench v2/v3, Cookiecutter Mid v2, Squid Trench v2/v4. |
| **Final-asset readiness** | **NOT READY: none of the six replacements.** No keyed RGBA, palette-indexed or real 128/256 regrid output exists. |
| 30 depth variants, 18 stage loops, 6×5 grid | **PENDING. Not done, not shipped, not reviewed.** |

Morphology and final-asset readiness are separate. A morphology pass here means only "this art direction is acceptable to take into the keying, indexing and regrid pipeline".

## What was inspected (every PNG opened as an image)

Root: `C:/SyncedProjects/Websites/Vultr-Phishing-Sandbox/ocean-style-prototypes/codex-creature-depth-evolution/`

- **Reports and manifests read:**
  - `C:/Users/warcr/AppData/Local/Temp/evolution-iteration-03-partial-qvl.md`
  - `C:/Users/warcr/AppData/Local/Temp/evolution-iteration-04-squid-staging-qvl.md`
  - `docs/evidence/evolution-sonnet-review-round-2.md`
  - `revisions/evolution-iteration-05/reference-manifest.json`
  - `docs/evidence/evolution-generation-plan-iteration-05.md`
  - `docs/evidence/evolution-generation-iteration-05-siphonophore.json`
  - `docs/evidence/evolution-generation-iteration-05-squid.json`
  - `palette-profiles.json`
  - `revisions/squid-kraken-v1/palette-profile.json`
  - Round-1 excerpts for Cookiecutter.
- **Candidates (native 1254²):**
  - Anglerfish Trench v2, Viperfish Mid v2, Viperfish Trench v2 (iteration-02)
  - Cookiecutter Mid v3 (iteration-03)
  - Siphonophore Trench v4 and Squid Trench v5 (iteration-05)
- **Lineage PNGs at 256 (correct sources):**
  - `variants/{anglerfish,viperfish,siphonophore,isopod-host,cookiecutter}-{base-rich,midnight-abyss,trench}-256.png`
  - `revisions/squid-kraken-v1/app-preview/squid-{base-rich,midnight-abyss,trench}-256.png`
- **Reference-only:** Squid Trench v2 (`squid-trench-v2-native.png`), staged Squid v4 (`~/.codex/generated_images/01a11681-…/exec-c2fd1c80-….png`), Siphonophore Trench v3.
- **Viewing aids opened:**
  - Per-line sheets fitted to 256 (long side 192) and 128×2 (BOX down, NEAREST up).
  - Two native zoom crops: the Siphonophore float and stem, and the Squid bundle.
- **Hash checks (all match the manifests and reports):**
  - Siphonophore v4 `a6edd95c…`; Squid v5 `a5feab4a…`; staged Squid v4 `4b4d446e…`.
  - Siphonophore v4 and Squid v5 are byte-identical to their `~/.codex/generated_images` thread files.
  - All five project reference hashes are unchanged.
  - Squid v5: the model reply said "Image generation returned no image", but one PNG exists in the exact thread folder. Its hash equals the project copy, so provenance rests on the thread-id match only.
- **Measurements:** my own PIL/numpy/scipy scripts. They are indicative, not proof of art quality.

## Measurements

| Check | Siphonophore v4 | Squid v5 |
|---|---|---|
| Mode, size | RGB 1254², no alpha | RGB 1254², no alpha |
| Background | Near #FF00FF, noisy. Corners drift to about (236–245, 12–37, 238–243). | Same drift: (236–244, 13–38, 238–243). |
| Foreground bbox, margins | x235–1043, y57–1188. L 18.7%, R 16.7%, **T 4.5%, B 5.2%**. | x79–1187, y305–935. **L 6.3%, R 5.3%**, T 24.3%, B 25.4%. |
| Connected components | 1 (no stray specks) | 1 |
| Enclosed key pockets | 25 (largest 3,126 px). Global tolerance key needed, not flood fill. | 3 (28, 18, 18 px) |
| Interior magenta | 0 px | 0 px |
| Pink fringe px (non-key) | 23 | 4 |
| Colours | 181k unique RGB (antialiased) | 114k unique RGB |
| Nearest palette colour, ΔRGB ≤30 / ≤60 | 57% / 96% | 78% / 99% |
| Pose axis | 121° | 21° |
| Footprint | 65% × 90% of canvas | 88% × 50% of canvas (Base and Mid are 75% × 45% at 256) |

Baselines for the pose axis, measured from the alpha mask at 256:

| Line | Base | Mid |
|---|---|---|
| Siphonophore | 123° | 125° |
| Squid | 24° | 22° |

Other files (my measurements):

| File | Finding |
|---|---|
| Cookiecutter Mid v3 | RGB, key mean about (251,3,252), 1 component, margins L/R 12.1%, T 34.8%, B 33.3%, 53k colours |
| Anglerfish Trench v2 | RGBA, 61.8% alpha 0, about 22.9k haze px (alpha 1–15), 11.9k soft px, 1 component, margins L 7.6%, R 5.0%, T 11.3%, B 8.5% |
| Viperfish Mid v2 | RGBA, 85.5% alpha 0, about 19.0k haze px, 9.3k soft px, 1 component, margins L 5.7%, R 3.5% |
| Viperfish Trench v2 | RGBA, 82.0% alpha 0, about 39.9k haze px, 15.9k soft px, 1 component, margins **L 3.0%, R 1.7%** |

## Scores (0.0–10.0)

Prog = progression. Ident = identity. Depth = depth escalation. Pal = palette-role fit. Craft = pixel craft. Read = readability/framing at intended size. **Morph = mean of those six.** BG = background feasibility, scored separately and not part of the morphology gate.

| Candidate | Prog | Ident | Depth | Pal | Craft | Read | **Morph** | BG | Morphology |
|---|---|---|---|---|---|---|---|---|---|
| Anglerfish Trench v2 | 8.5 | 9.0 | 8.3 | 8.0 | 8.0 | 8.2 | **8.3** | 7.0 | ACCEPT |
| Viperfish Mid v2 | 8.5 | 8.3 | 8.0 | 8.5 | 7.7 | 7.7 | **8.1** | 7.0 | ACCEPT (thin) |
| Viperfish Trench v2 | 8.5 | 8.3 | 8.8 | 8.0 | 7.5 | 7.5 | **8.1** | 6.5 | ACCEPT (thin) |
| Siphonophore Trench v4 | 8.0 | 8.0 | 8.5 | 8.0 | 8.2 | 7.8 | **8.1** | 8.0 | ACCEPT (thin) |
| Cookiecutter Mid v3 | 8.0 | 8.8 | 7.5 | 8.5 | 7.8 | 8.5 | **8.2** | 9.0 | ACCEPT |
| Squid Trench v5 | 8.5 | 8.5 | 7.8 | 8.5 | 8.0 | 8.3 | **8.3** | 8.5 | ACCEPT |
| Isopod Host Fish (unchanged) | 7.8 | 8.5 | 7.3 | 8.5 | 8.0 | 8.5 | 8.1 | n/a | Valid, unchanged |

## Family lines (Base → Mid → Trench)

| Line | Components used | Valid? | Note |
|---|---|---|---|
| Anglerfish | Base, current Mid, **Trench v2** | **Valid** | Same left-facing pose family. Trench adds long pointed orange spines on a grey fin base, a larger esca and denser teeth. |
| Viperfish | Base, **Mid v2**, **Trench v2** | **Valid** | The clearest Mid→Trench escalation of any line. Both candidates are finer-pitched than the chunkier Base. |
| Siphonophore | Base, current Mid, **Trench v4** | **Valid, thin** | Same lean and bulb float. Colony is stubbier with about 7 large zooids, against Mid's long feathery strand with about 12 small ones. Reads as growth, not a different species. |
| Isopod Host Fish | Base, Mid, Trench (unchanged) | **Valid** | Smooth → ridged plates → scalloped scales. The advance is mostly surface texture, so it is the weakest passing line. |
| Cookiecutter | Base, **Mid v3**, current Trench | **Valid** | Light seal-headed Base → mid-dark outlined shark with one dorsal fin → dark Trench with two dorsal fins and a wider tail. The Trench keeps headroom over v3. |
| Squid | Base, current Mid, **Trench v5** | **Valid** | Pose, facing and footprint continuity are restored, and the Trench escalates. |

## Candidate notes

### Squid Trench v5: ACCEPT, 8.3

- **Pose family, the required gate: pass.**
  - Head, eye and bundle sit lower-left; the frilled fin sits upper-right.
  - Axis is 21°, against Base 24° and Mid 22°. Nothing is rotated.
  - Fitted next to Base and Mid at 256, it occupies the same footprint, which the staged v4 did not (v4 was about 3× larger and faced down-right).
- **Escalation over Mid:**
  - Longer, slimmer torpedo mantle with scar cuts.
  - Stepped, wavy yellow rear fin: the frill that v2 lacked.
  - Large dark eye with a glint.
  - One thick blue bundle with ringed sucker rows and about 3–4 hooked yellow tips.
  - The bundle is compact and grouped: no radial spread, no curl, no detached clubs. It is cleaner than Mid's splayed arms and clubs.
- **Identity:** a long torpedo mantle, rear fin, large eye and eight-arm layout read as squid, not octopus. The cuttlefish drift of Mid and v2 is largely gone.
- **Weaknesses:**
  - Depth escalation is the lowest column (7.8). The mantle is brighter and more saturated than Mid's dusty red, and the bundle is shorter than Mid's trailing arms. It reads more mature than deep. The depth colour pass can darken it.
  - The scar cuts are 1–2 px lines at 256 and will vanish or alias at 128. Sucker rings collapse to speckle at 128. Do not let either carry meaning.
  - The eye is smaller than staged v4's.
  - Interior detail is finer than Base's chunky pixels. Regrid will matter.
  - The right margin of 5.3% is under the requested 6% (a fit step fixes this).
- **BG 8.5:** flat near-key field, 1 component, no interior magenta, 3 tiny pockets, outline separates art from key. Key by tolerance (distance ≲100), not exact #FF00FF.

### Siphonophore Trench v4: ACCEPT (thin), 8.1

- **Spec compliance (all measured or counted):**
  - One connected colony with one continuous wavy purple stem.
  - About 22 thick separated tendrils with large peach tip beads (counted from the image).
  - Each zooid mouth is dark with 2 small pale teeth (the request allowed 2–3).
  - Float is a scalloped, crested bulb about 26% of sprite width (limit 35%). It does not read as a jellyfish bell.
  - Diagonal lean is kept: axis 121°, against Mid 125°.
- **Escalation:** larger float with a crest and glow stripes, big bell zooids with dark toothed mouths, beaded tendrils. The v3 rejection reasons are all fixed: jellyfish dominance, vertical pose and fang rows.
- **Identity:** reads siphonophore. Zooid mouths with pale teeth read as small faces, as Mid's already do. The float is slightly pumpkin or acorn-like.
- **Weaknesses:**
  - **Margins T 4.5% and B 5.2%** are under the ≥6% requested. The sprite fills 90% of the canvas height, so a refit scales it by about 0.83.
  - Colony density and aspect differ from Base and Mid: much stubbier and fewer zooids. Valid as growth, but it is the largest silhouette change in the set.
  - Pixel pitch (median same-colour run about 3 px at 1254) is finer than Mid's coarse grid. The request asked for Mid's coarse scale. At 128 the teeth and fine stem texture will collapse. Tendrils (about 2–3 px at 128) and bead tips should survive.
  - Tendrils cross zooids in the lower-right, which adds clutter.
  - Zooid bells read more steel-blue than the profile teal. The float is brown-orange, not the coral red of the tertiary profile. Palette fit is 57% within ΔRGB 30 and 96% within 60.
- **BG 8.0, with hazards:**
  - 25 enclosed key pockets, so a global tolerance key is required.
  - Corner drift is noisy.
  - Pink wisps near the first zooid, pinkish dots on two crown spikes, and a thin orange curl by the stem could be eaten by despill. Check these after keying.

### Cookiecutter Mid v3: ACCEPT, 8.2

- **Sequence:** Base → v3 → current Trench is a genuine middle step. Same left-facing pose family. Smaller ring mouth, bold orange collar, a single dorsal fin, a modest forked tail, a thick dark outline.
- **Weaknesses:**
  - **Advantage over the current Mid is small.** The current Mid is already a darker ring-mouth shark. v3 is lighter and chunkier, with a thicker outline and a "cute" eye. The depth gradient Base light → v3 → dark Trench is fine, but this is mostly a lateral swap.
  - Art pitch is about 13 px at 1254 (about 2.6 px at 256). That is chunkier than the Base and Trench neighbours, so the regrid must unify the pitch.
- **BG 9.0:** cleanest key: 1 component, no interior pink, and the key is flat.
- **Provenance:** the generation log said "returned no image", but the file exists with a matching hash. Fix the log text before it is cited.

### Anglerfish Trench v2: ACCEPT, 8.3

- Strongest identity in the set.
- Escalates over Mid with longer pointed orange spines, a bigger esca, denser teeth and a heavier fin.
- Interior dither speckle and a chunky outline are minor.
- RGBA with alpha 254 and haze, so it needs a binary alpha threshold.
- Right margin is 5.0%, so refit.

### Viperfish Mid v2 and Trench v2: ACCEPT (thin), 8.1 each

- **Mid v2** adds a dorsal lure, a chin barbel with a lit tip, protruding fangs and a belly photophore row. It is no longer a recolour of Base.
- **Trench v2** adds a thicker lure, an opened jaw, a taller dorsal fin, double photophore rows and a glowing tail fringe. It clearly advances over Mid v2.
- **At the 128×2 preview:**
  - Lure and barbel are about 1 px lines and fragile.
  - Photophores read as dots.
  - The Trench tail glow gets noisy.
- **Margins:** Trench v2 has L 3.0% and R 1.7%; Mid v2 has R 3.5%. Both need a refit.
- **Identity:** the lure plus barbel plus fangs lean toward Anglerfish. The elongated body, forked tail and oversized jaw keep it viperfish.
- Both are RGBA with alpha 254 and haze, so they need a threshold.

### Isopod Host Fish: unchanged and valid

The line was re-opened and is unchanged. It is the lowest-margin valid line, but it is not a replacement, so the >8.0 gate does not apply.

## Final-asset readiness (separate from morphology)

Required for every candidate, and none of it is done: key or threshold to true RGBA, despill, palette indexing against the family profile, regrid to the stage pitch and margin, a real 128/256 review, then integration.

| Candidate | State | Blocking steps and hazards |
|---|---|---|
| Squid Trench v5 | RGB, near-key magenta | Tolerance key plus despill. Index to the Squid roles. Refit (R margin 5.3%). Check the facing is preserved. Check scars and suckers at 128. |
| Siphonophore Trench v4 | RGB, noisy magenta | Global tolerance key (25 pockets). Despill. Check the pink and orange wisps. Refit (T/B margins under 6%). Regrid to Mid's coarser pitch. Check teeth at 128. |
| Cookiecutter Mid v3 | RGB, clean magenta | Key, then regrid the 13 px pitch. Refit. |
| Anglerfish Trench v2 | RGBA, alpha 254 and haze | Binary alpha threshold. Refit to margin. Index. |
| Viperfish Mid v2, Trench v2 | RGBA, alpha 254 and haze | Binary alpha threshold. Refit (edge margins 1.7–5.7%). Index. Real 128 check for lure, barbel and tail glow. |
| Isopod Host Fish | Existing 256 RGBA | No change. The depth colour pass still applies. |

## Rejects and narrow prompts

**No morphology rejects, so no mandatory regeneration.** Do not generate until the parent decides. Any regeneration needs a fresh tool-action review. Only if a reviewer treats the thin margins as blocking:

1. **Siphonophore Trench v4: refit first, not regeneration.** Scale the whole sprite by about 0.83 so there is ≥6% key on all sides. If it must be regenerated, use v4 as Image 1, keep everything, and change only:
   - Keep ≥7% empty key on all four sides.
   - Reduce tendril overlap on the lower-right zooids.
   - Match Mid's coarse pixel grid.
   - No pink wisps or stray filaments.
   - Float stays ≤30% of sprite width.
2. **Cookiecutter Mid v3: no regeneration.** Keep the current Mid as a fallback if the regrid makes v3 look chunkier than its neighbours.
3. **Viperfish, Anglerfish and Squid: no prompts.** Fix the margins and the alpha in the pipeline.

**Reject triggers at the pipeline stage:**
- Squid: reject any fit that rotates or mirrors the pose, or clips the right-hand hook tips.
- Siphonophore: reject if despill removes the crown-spike tips or the tip-bead outlines, or if the 128 regrid loses the float crest.
- Any candidate: reject if a keyed copy leaves a magenta halo on dark outlines.

## Residual risks

- The gate is thin: Siphonophore v4, Viperfish Mid v2 and Viperfish Trench v2 are at 8.1. These are my visual scores with simple pixel statistics, and a different reviewer could land at or under 8.0.
- The real 128/256 pipeline was not run. My previews were plain resizes of in-memory keyed copies, so readability is unverified. Highest risk: Viperfish (lure, barbel, tail glow), Siphonophore (teeth, stem) and Squid (scars, suckers).
- Pixel pitch is inconsistent across candidates: Cookiecutter v3 is chunky, while Siphonophore v4 and Viperfish v2 are fine. Regridding could change every accepted look.
- The magenta RGB files (Squid v5, Siphonophore v4, Cookiecutter v3) have noisy near-key backgrounds, 114k–181k colours and (for Siphonophore) 25 enclosed pockets. A keying failure is the largest remaining production risk for those three.
- Squid v5 and Cookiecutter v3 came from tool calls whose model reply said "no image", but a PNG exists in the exact thread folder. Provenance relies on thread-id and hash only.
- Squid v4 (the staged reference image) lives only in `~/.codex/generated_images` and is not copied into the project. It is no longer needed, since v5 supersedes it.
- The gallery label must stay "Candidate preview · redraw pending". No candidate is accepted final art.

## Pending requirement (not done, not shipped, not claimed)

- **30 depth-coloured family/depth variants:** 6 families × 5 depth bands. None exist or were reviewed.
- **18 stage loops:** 6 families × 3 stages (Base, Mid, Trench). None exist or were reviewed.
- Both sets **must be used on the 6×5 grid**.
