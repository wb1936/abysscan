# Ocean Evolution Gallery — Independent Progression Review (Sonnet 5.5, Round 2)

Read-only review. No repo files were edited or generated, apart from this report. Scratch contact sheets went to the OS temp folder only.

## Verdict: NOT ACCEPTED

Three of six candidates pass. Three stages must be regenerated.

| Stage | Result |
|---|---|
| Anglerfish Trench v2 | **ACCEPT** (8.2) |
| Viperfish Midnight/Abyss v2 | **ACCEPT** (8.1) |
| Viperfish Trench v2 | **ACCEPT** (8.1) |
| Siphonophore Trench v2 | **REGENERATE** (6.8) — no alpha, baked checkerboard; readability |
| Cookiecutter Midnight/Abyss v2 | **REGENERATE** (6.4) — no alpha; overshoots, so the Trench no longer advances |
| Squid Trench v2 | **REGENERATE** (7.1, about 8.1 on art alone) — no alpha only; art is good |

Acceptance gates:

| Gate | Result |
|---|---|
| Every line is a valid progression | Fails on Cookiecutter (Mid ≈ Trench). Siphonophore and Squid fail on transparency. |
| Replacements score above 8.0 | Fails for three of six. |
| Trench advances beyond Mid | Fails on Cookiecutter only. |
| Squid keeps one compact grouped bundle, no Octopus-like radial spread | **Passes** for the v2 art. |

The five-depth colour pass is pending by design and was not scored.

## Inspected

- **Current set:** all 18 PNGs, each opened individually:
  - `variants/{anglerfish,viperfish,siphonophore,isopod-host,cookiecutter}-{base-rich,midnight-abyss,trench}-256.png`
  - `revisions/squid-kraken-v1/app-preview/squid-{base-rich,midnight-abyss,trench}-256.png`
- **New candidates:** all six PNGs in `revisions/evolution-iteration-02/`, each opened at native 1254². The SHA-256 of every file matches the task list.
- **Context:** round-1 review, `palette-profiles.json`, `squid-kraken-v1/palette-profile.json`, `app-preview-manifest.json` (Squid), `requests/squid-trench-v2.txt`, `evolution-generation-iteration-02-b.json` and the imagegen action review.
- **Pixel measurements (my own scripts, not a proven measure of art quality):**
  - Mode, alpha histogram, soft-edge pixel counts and bounding boxes.
  - Corner sampling of the three RGB files.
  - Nearest-role-colour distance for foreground pixels.
  - Bounding-box-normalised side-by-side sheets for each family.

## Transparency findings (measured)

| Candidate | Mode | Finding |
|---|---|---|
| Anglerfish Trench v2 | RGBA | 62% alpha 0. The sprite is almost entirely alpha 254, not 255. About 23k pixels carry faint alpha 1–15 haze. A binary threshold in the offline pipeline fixes both. |
| Viperfish Mid v2 | RGBA | Same pattern: about 19k haze pixels, about 6k soft-edge pixels. |
| Viperfish Trench v2 | RGBA | Same pattern: about 40k haze pixels, about 11k soft-edge pixels. The tail-fringe glow is still hard-edged pixel clusters; I checked it zoomed on magenta. |
| Siphonophore Trench v2 | **RGB** | **No alpha.** A fake grey/white checkerboard with swirl noise is baked into opaque pixels. |
| Cookiecutter Mid v2 | **RGB** | **No alpha.** Baked checkerboard. |
| Squid Trench v2 | **RGB** | **No alpha.** Baked checkerboard with faint white swirl artefacts. |

The generation report already logs `alpha_defects: 3` for the second batch. I confirmed it independently.

## Family lines (Base → Midnight/Abyss → Trench)

Scores are 0–10: Prog = progression, Ident = identity, Depth = depth escalation, Pal = palette-role fit, Craft = pixel craft, Alpha = transparency, Read = readability.

| Family line | Prog | Ident | Depth | Pal | Craft | Alpha | Read | Mean | Line status |
|---|---|---|---|---|---|---|---|---|---|
| Anglerfish: Base → Mid (current) → **Trench v2** | 8.5 | 9 | 8 | 8 | 8 | 8 | 8.5 | 8.3 | Valid |
| Viperfish: Base → **Mid v2** → **Trench v2** | 8.5 | 8.5 | 8.5 | 8 | 7.5 | 8 | 7.5 | 8.1 | Valid |
| Siphonophore: Base → Mid → **Trench v2** | 8.5 | 8 | 9 | 7.5 | 7 | 1 | 6.5 | 6.8 | Invalid: alpha, readability |
| Isopod Host Fish: unchanged | 7.5 | 8.5 | 7 | 8.5 | 8 | 9 | 8.5 | 8.1 | Valid (unchanged) |
| Cookiecutter: Base → **Mid v2** → Trench (current) | 5 | 9 | 5 | 8 | 8 | 1 | 8.5 | 6.4 | Invalid: Mid overshoots, no alpha |
| Squid → Kraken: Base → Mid (current) → **Trench v2** | 8 | 7.5 | 7.5 | 9 | 8.5 | 1 | 8 | 7.1 | Invalid on alpha alone; 8.1 without the alpha criterion |

## Changed targets

### 1. Anglerfish Trench v2 — ACCEPT (8.2)

| Criterion | Score |
|---|---|
| Progression | 8.5 |
| Identity | 9 |
| Depth escalation | 8 |
| Palette-role fit | 8 |
| Pixel craft | 8 |
| Transparency | 7.5 |
| Readability | 8.5 |

- **Progression:** this fixes the round-1 problem. It is darker than Mid and keeps the same facing direction and pose family. It adds three tall orange dorsal spines, a larger esca with a highlight, longer and more irregular teeth in two ranks, dermal spots and heavier fins. It now reads as a more menacing escalation of Mid, not a brighter cartoon.
- **Palette:** about 84% of foreground pixels are within ΔRGB 30 of a profile colour, and 100% are within 60. The big dorsal spikes use the tertiary orange, which the profile defines as "small dorsal accents". That is a mild scale stretch, not a violation.
- **Caveat:** the lure is larger but not truly glowing, and there is no second lure. The advance is structural, so the gate is met without them.
- **Transparency and craft:** see the transparency table. Interior dither speckle is slightly noisy.
- **Framing:** the sprite fills about 87% of the canvas width. The offline framing step must re-fit it to the usual 32 px margin.

### 2. Viperfish Midnight/Abyss v2 — ACCEPT (8.1)

| Criterion | Score |
|---|---|
| Progression | 8.5 |
| Identity | 8.5 |
| Depth escalation | 8 |
| Palette-role fit | 8.5 |
| Pixel craft | 7.5 |
| Transparency | 7.5 |
| Readability | 8 |

- **Progression:** this fixes the round-1 "recolour only" problem. It adds a long dorsal ray with a luminous tip, a chin barbel with a luminous tip, longer fangs that protrude past the jaw, a deeper-set eye and a visible belly photophore row. The silhouette is clearly different from Base.
- **Craft:** edges are slightly softer and finer than the chunky Base. The pixel scale is mismatched with Base but acceptable.
- **Risk:** the dorsal lure plus barbel plus fangs edge toward the Anglerfish identity. It stays viperfish: the body is elongated, the tail is forked and the jaw is oversized.

### 3. Viperfish Trench v2 — ACCEPT (8.1)

| Criterion | Score |
|---|---|
| Progression | 8.5 |
| Identity | 8.5 |
| Depth escalation | 9 |
| Palette-role fit | 8 |
| Pixel craft | 7.5 |
| Transparency | 7.5 |
| Readability | 8 |

- **Progression:** this clearly advances beyond the new Mid. It has a thicker curved lure with a bright tip, bigger fangs, an opened jaw, a taller dorsal fin, dense double photophore rows and a glowing tail fringe.
- **Palette:** the profile role is "sparse lateral photophores". The dense rows plus tail glow stretch it, but the round-1 prompt requested this. About 72% of foreground pixels are within ΔRGB 30; the rest are mostly antialias transitions.
- **Craft:** the photophore dots are too uniform and round.
- **Framing:** the tail tips come within about 17 px of the right edge at 1254 px, which is about 3.5 px at 256. Re-fit in the framing step.

### 4. Siphonophore Trench v2 — REGENERATE (6.8)

| Criterion | Score |
|---|---|
| Progression | 8.5 |
| Identity | 8 |
| Depth escalation | 9 |
| Palette-role fit | 7.5 |
| Pixel craft | 7 |
| Transparency | **1** |
| Readability | 6.5 |

- **Art direction is right:**
  - An orange-red umbrella float replaces the small bulb.
  - There is a wavy purple stem and larger varied zooids with mouths.
  - A second dangling tentacle layer ends in glowing orange tips.
  - The silhouette is clearly wider than the thin diagonal.
- **Hard fail, transparency:** the file is RGB with a baked checkerboard. The generation report notes the same defect.
- **Readability:** about 40 or more thin tendrils with dot tips will become mush at 128 logical or 256 display. Detail is much finer than the Base and Mid pixel scale.
- **Framing:** the float nearly touches the top edge, with about 2% margin, and the tendril tips near the bottom are tight too.
- **Palette:** the float is large. A float is the tertiary role, so it is still on role.

### 5. Cookiecutter Midnight/Abyss v2 — REGENERATE (6.4)

| Criterion | Score |
|---|---|
| Progression | 5 |
| Identity | 9 |
| Depth escalation | 5 |
| Palette-role fit | 8 |
| Pixel craft | 8 |
| Transparency | **1** |
| Readability | 9 |

- **Overshoots:** it already has the full shark body, a tall swept first dorsal fin plus a second dorsal fin, a wide forked tail, a large ring-toothed mouth and a bold orange collar. In the bounding-box-normalised sheet it is as advanced as the existing Trench, which is darker and slightly smaller-finned.
- **Gate fail:** the Base → Mid v2 jump is big, because it goes from a round seal-like head to a full shark. Mid v2 → Trench is nearly a stall. "Trench advances beyond Mid" fails, and the Trench anchor has no headroom.
- **Hard fail, transparency:** the file is RGB with a baked checkerboard.
- **Otherwise good:** the art is clean and readable, and the palette roles are right.

### 6. Squid Trench v2 — REGENERATE (7.1; about 8.1 on art alone)

| Criterion | Score |
|---|---|
| Progression | 8 |
| Identity | 7.5 |
| Depth escalation | 7.5 |
| Palette-role fit | 9 |
| Pixel craft | 8.5 |
| Transparency | **1** |
| Readability | 8 |

- **Bundle rule met:**
  - One compact, grouped bundle.
  - Same facing direction as Mid.
  - No radial spread.
  - No detached clubs and no curled-arm spiral.
  - The arms read as a single blue fan leaving the head, with two hooked yellow tips, so it is not octopus-like.
- **Palette:** about 91% of foreground pixels are within ΔRGB 30 of a profile colour. Mantle, bundle and tertiary roles match the Squid profile.
- **Advance over Mid:**
  - Larger mantle with scar marks and keeps the striped pattern.
  - Larger fins.
  - Bigger dark eye with a glint.
  - Thicker bundle with sucker rows and hooked tips.
- **Weaknesses:**
  - The advance is moderate. The bundle is shorter and tighter than Mid's splayed arms, not "longer".
  - The yellow fin edge is not visibly frilled as requested.
  - The mantle still reads slightly cuttlefish-like, as in the existing Mid.
  - None of these alone fails the line.
- **Hard fail, transparency:** the file is RGB with a baked checkerboard and swirl noise. Chroma-keying could be risky because the cream scars and eye highlight are low-saturation.

## Unchanged stages (re-opened, concur with round 1)

- **Isopod Host Fish:** valid. Base → plated Mid → scale-scalloped Trench. The Trench advance is mostly surface texture, so it is the weakest passing stage.
- **Anglerfish Mid:** marginal pass. It is the base for the new Trench.
- **Squid Base and Mid:** pass. Mid is "candidate-refresh-pending" in the manifest and remains the immediate lineage for Trench.
- **Cookiecutter Trench (current):** still the strongest unchanged anchor. The new Mid v2 collides with it.
- **Siphonophore Mid:** fine. The pixel scale already drifts finer than Base.

## Narrow next-round prompts

Do not generate until the parent reviews. These need a fresh tool-action review.

**Transparency approach (applies to all three).** The native tool returned a baked checkerboard for these three candidates. The parent must choose before the next round: ask for true alpha again, or ask for a flat chroma-key background and key it offline. A key background such as #FF00FF is outside the palette and keys cleanly. Do not tell the model to "draw a transparent background"; for these three that produced a fake checkerboard.

1. **Siphonophore Trench.**
   - Keep the v2 composition: umbrella float, wavy stem, bigger zooids, wider diagonal.
   - Reduce tendril count to about half, and draw them thicker with larger tip beads, so they read at 128 px.
   - Match the Mid pixel scale and use flat stepped shading with no dither noise.
   - Keep at least 6% margin on all sides, with the float not touching the canvas top.
   - Use only the role colours and neutrals from `palette-profiles.json`.
   - One continuous stem and no detached parts.
   - No checkerboard or background.

2. **Cookiecutter Midnight/Abyss (recommended: regenerate Mid, keep Trench).**
   - Image 1 is Base, Image 2 is the current Trench; anchor Mid roughly midway between them.
   - Keep a mostly cigar body with a rounded head, a visible ring mouth and collar.
   - Add only one low dorsal fin, about half the Trench fin height, with no second dorsal.
   - Make the tail modest and the pectoral fins small.
   - Draw the collar slightly thicker and darker than Base, and keep the ring mouth smaller than the Trench.
   - Keep the Base pose family and facing direction, with a darker outlined body.
   - Leave visible headroom for the Trench: taller fin, wider tail and larger mouth.
   - No checkerboard or background.
   - **Alternative:** keep v2 as the Mid after a matte fix. Then regenerate the Trench to clearly escalate (bigger body, larger fins, scarred skin, double tooth ring). That replaces a currently valid Trench, so I do not recommend it.

3. **Squid Trench.**
   - Reproduce the v2 composition exactly: same mantle with stripes and scars, same single compact bundle with hooked tips and sucker rows, same eye and facing.
   - Optional micro-change: add a stepped, wavy yellow fin edge.
   - Fix only the background.
   - Keep the bundle compact and grouped, with no radial spread and no detached arms.
   - Reuse the Squid profile colours.
   - Do not use or modify any Octopus asset.

## Residual risks

- Three accepted candidates sit at only about 8.1–8.2. Their margin over the 8.0 gate is thin. It is my visual judgement, supported by simple pixel statistics.
- Alpha is fine at the gallery level only after offline thresholding. The three RGBA candidates carry alpha 254 and faint haze, so the existing binary-alpha pipeline must run before use.
- Accepted candidates use finer pixel detail than the chunkier Base stages, so Viperfish and Anglerfish may look slightly inconsistent in-line. The 128/256 downscale will affect this.
- Candidates were judged at 1254² native and in bounding-box-normalised sheets, not through the actual 128/256 pipeline, so final readability, especially for Siphonophore and Viperfish, is not verified.
- Status labels in the gallery must stay "Candidate preview · redraw pending". No candidate is accepted final art.

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Opened all 18 current PNGs and all 6 candidates, then checked sha256 and alpha. Report scores each family and each changed target on the 7 criteria. It gives verdicts (3 ACCEPT, 3 REGENERATE), narrow regeneration prompts and residual risks."
    }
  ],
  "changedFiles": [
    "docs/evidence/evolution-sonnet-review-round-2.md"
  ],
  "testsAddedOrUpdated": [],
  "commandsRun": [
    {
      "command": "sha256sum evolution-iteration-02/*.png",
      "result": "passed",
      "summary": "All 6 hashes match the task list."
    },
    {
      "command": "python (PIL/numpy) mode, alpha histogram, corner checkerboard sampling and palette-distance checks",
      "result": "passed",
      "summary": "3 candidates (siphonophore, cookiecutter-mid, squid-trench) are RGB with a baked checkerboard; 3 are RGBA with alpha 254 and faint haze."
    },
    {
      "command": "python (PIL) bounding-box-normalised contact sheets to OS temp, plus a tail crop on magenta",
      "result": "passed",
      "summary": "Used for side-by-side lineage comparison. Nothing written to the repo."
    }
  ],
  "validationOutput": [
    "RGB, no alpha: siphonophore-trench-v2, cookiecutter-midnight-abyss-v2, squid-trench-v2",
    "RGBA: anglerfish-trench-v2, viperfish-midnight-abyss-v2, viperfish-trench-v2 (alpha 254 body, haze pixels)",
    "Nearest palette colour within 30: anglerfish-trench 84%, viperfish-mid 88%, viperfish-trench 72%, siphonophore-trench 63%, cookiecutter-mid 68%, squid-trench 91%"
  ],
  "residualRisks": [
    "Three accepted candidates only marginally clear 8.0; the scores are visual judgement.",
    "Pipeline readability at 128/256 was not verified, especially for Siphonophore and Viperfish.",
    "The transparency fix for the three RGB files needs a parent decision between true alpha and chroma-key.",
    "The five-depth colour pass is pending and was not reviewed."
  ],
  "noStagedFiles": true,
  "diffSummary": "Added one review report; no other repo changes.",
  "reviewFindings": [
    "blocker: siphonophore-trench-v2-native.png - RGB with a baked checkerboard (no alpha) and detail too fine for 128/256 readability",
    "blocker: cookiecutter-midnight-abyss-v2-native.png - RGB with a baked checkerboard, and Mid overshoots to roughly the Trench form so Trench no longer advances",
    "blocker: squid-trench-v2-native.png - RGB with a baked checkerboard; art itself passes the one-compact-bundle gate and has no Octopus-like radial spread",
    "no blockers: anglerfish-trench-v2, viperfish-midnight-abyss-v2, viperfish-trench-v2"
  ],
  "manualNotes": "Verdict is NOT ACCEPTED. Regenerate Siphonophore Trench, Cookiecutter Midnight/Abyss and Squid Trench (alpha only). Keep Anglerfish Trench v2, Viperfish Mid v2 and Viperfish Trench v2. Bash cat is blocked in this harness, so file reads used the read tool."
}
```
