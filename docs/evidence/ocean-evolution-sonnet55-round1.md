# Ocean Evolution Gallery — Independent Visual Progression Review (Sonnet 5.5, Round 1)

Scope: read-only review. No files edited, no images generated. All deep art is treated as candidate-only / redraw-pending.

Inspected:
- `docs/evidence/ocean-evolution-gallery-three-form-current-20261007-1119.png` (full-page capture)
- `ocean-style-prototypes/codex-creature-depth-evolution/index.html`
- All 18 current 256 px PNGs, opened individually: `variants/{anglerfish,viperfish,siphonophore,isopod-host,cookiecutter}-{base-rich,midnight-abyss,trench}-256.png` and `revisions/squid-kraken-v1/app-preview/squid-{base-rich,midnight-abyss,trench}-256.png`
- `revisions/squid-kraken-v1/palette-profile.json` and `revisions/squid-kraken-v1/app-preview-manifest.json`
- `variants/octopus-trench-256.png`, viewed for identity comparison only

## Overall verdict: NOT ACCEPTED

Only 1 of 6 families (Isopod Host Fish) passes outright. Five families fail:
- Anglerfish Trench regresses visually.
- Viperfish is effectively a recolor.
- Siphonophore Trench stalls at the mid form.
- Cookiecutter Mid is barely different from its base.
- Squid Trench breaks the palette profile's anatomy constraint.

Stages to replace (6):

| # | Family | Stage |
|---|---|---|
| 1 | Anglerfish | Trench |
| 2 | Viperfish | Midnight/Abyss |
| 3 | Viperfish | Trench |
| 4 | Siphonophore | Trench |
| 5 | Cookiecutter Shark | Midnight/Abyss |
| 6 | Squid → Kraken | Trench |

Marginal stages that pass and can stay unless the parent wants extra margin: Anglerfish Mid, Squid Mid, Isopod Trench.

## Technical checks (all 18 PNGs)

- Every PNG is 256×256 RGBA with a transparent background. The alpha bounding boxes sit inside a 32 px margin, so there is no clipping.
- Pixel-art style is mostly consistent. Each sprite uses about 10–12 flat colours, hard edges and dark outlines.
- Two soft spots on pixel density and silhouette:
  - Siphonophore Mid and Trench use visibly finer detail than the chunkier Base.
  - Squid Mid has a "cuttlefish-like" rear fin band.
- Viperfish (about 62 px tall in the 256 canvas) and Cookiecutter (about 100 px tall) render small in the 290 px gallery artboards. Fine detail such as photophores and teeth is hard to read at display size.
- Pixel overlap and colour-difference numbers back up the visual read:
  - Viperfish, Isopod and Anglerfish keep Base/Mid/Trench silhouette overlap (IoU) around 0.83–0.89, so these are same-pose variants.
  - Cookiecutter Base→Mid IoU is 0.92, which is nearly identical.
  - Squid Mid→Trench IoU is 0.41, a large pose and arm change.

## Per-family results

| Family | Verdict | Stages needing replacement |
|---|---|---|
| Anglerfish | REGENERATE | Trench |
| Viperfish | REGENERATE | Midnight/Abyss + Trench |
| Siphonophore | REGENERATE | Trench |
| Isopod Host Fish | VALID | none |
| Cookiecutter Shark | REGENERATE | Midnight/Abyss |
| Squid → Kraken | REGENERATE | Trench |

### 1. Anglerfish — REGENERATE (Trench)

| Stage | Score | Visual evidence |
|---|---|---|
| Base (Sunlight/Twilight) | 7 | Clear anglerfish: stalk with orange esca, big-toothed gaping jaw, side gill disc, fan tail, orange dorsal spines. |
| Midnight/Abyss | 6 | Same pose. Changes are real but modest: darker teal, dark outlines, thinner and longer curved lure stalk, larger esca, denser and larger needle teeth, ribbed tail and pectoral fins. Reads as a more menacing, more detailed version. Surface-heavy but not a recolor. Marginal pass. |
| Trench | 4 | Same pose again. It is brighter and cleaner than Mid, with lighter teal and less shadow, so it looks more cartoonish and less deep-sea. The orange dorsal spines are larger and the esca is slightly bigger, but there is no new structure: no second lure, no extra dentition, no bioluminescent glow, no armoured or scarred skin. Teeth count and size are comparable to Mid. It does not clearly advance beyond Mid. |

Identity is preserved at every stage. Transparency and readability are good, as it is the largest sprite.

### 2. Viperfish — REGENERATE (Midnight/Abyss and Trench)

| Stage | Score | Visual evidence |
|---|---|---|
| Base | 6 | Clear elongated viperfish with huge fangs, dorsal fin, forked tail and a faint photophore line. |
| Midnight/Abyss | 3 | Identical pose, silhouette and fin layout. Only change: brighter cyan body gradient and a visible row of photophore dots. Effectively a lighting and palette change. |
| Trench | 3 | Nearly identical to Mid. The photophores are a touch larger, the dorsal fin is slightly taller, and the teeth are marginally more skeletal. No new anatomy such as a long dorsal ray, chin barbel, extended fangs or hinged jaw. Not a convincing escalation. |

Identity is preserved. Readability is weak at display size: the sprite is tiny in the card and the photophore and teeth changes are hard to see. In the gallery capture the three cards look practically the same.

### 3. Siphonophore — REGENERATE (Trench)

| Stage | Score | Visual evidence |
|---|---|---|
| Base | 6 | Diagonal colony with a pale pneumatophore bulb and teal zooid clusters, chunky pixel scale. Recognisable as a siphonophore. |
| Midnight/Abyss | 5 | More legible colony. A purple central stem shows. The zooid clusters are denser and carry dangling tentacle fringe. The bulb becomes a deeper red-orange. Moderate structural change, acceptable. Pixel detail is finer than Base. |
| Trench | 3 | Nearly the same as Mid: the same stem, bulb and cluster layout, with slightly longer and more numerous tendrils. The silhouette is thinner and the whole figure is still a thin diagonal line. No new colony morphology such as larger lure tentacles, a stinging-cell battery, a bell or a second float. Weak escalation. |

Identity is preserved. Readability is acceptable but small: it is a thin diagonal that loses detail at card size.

### 4. Isopod Host Fish — VALID

| Stage | Score | Visual evidence |
|---|---|---|
| Base | 5 | Flat teal block-banded whale-like fish with a toothy mouth and a parasite shape inside. Simple but recognisable. |
| Midnight/Abyss | 7 | Meaningful evolution. The flat colour blocks become armoured ridged plates and dorsal ridge spikes, with dark outlines, a more textured pale underside and a more prominent isopod in the mouth. Clearly a hardened, more dangerous form. |
| Trench | 6 | Further escalation: fully scalloped overlapping scale plates over the body, sharper spines, a slightly fiercer eye and a fuller mouth. It advances beyond Mid, but mostly through surface texture and more spikes. The silhouette is unchanged (IoU about 0.89 against Mid). |

Identity, readability and transparency are good. This is acceptable, but Trench is the weakest passing stage. If the parent regenerates anything for margin, Trench is next.

### 5. Cookiecutter Shark — REGENERATE (Midnight/Abyss)

| Stage | Score | Visual evidence |
|---|---|---|
| Base | 6 | Small, round-headed bluish cookiecutter with a round toothy mouth and a magenta collar. Recognisable from the circular bite mouth and collar. |
| Midnight/Abyss | 4 | Near-identical pose and silhouette to Base (IoU 0.92). Changes are a darker body, outlining, a slightly longer head and a few more teeth in the mouth, plus a thicker red collar. Reads as the same sprite, darker. |
| Trench | 7 | Strongest escalation in the set. It is a larger and more shark-like body, with a taller swept dorsal fin, a wide tail, a large ring-toothed circular mouth and a bright orange-red collar. It clearly advances. |

The Trench form leaps from a pose that Mid never approached, so the progression Base→Mid→Trench is discontinuous. Regenerate Mid as a genuine intermediate step and keep Trench as the anchor. Identity is preserved. The sprite is smallish at display size, but the ring mouth and collar read.

### 6. Squid → Kraken — REGENERATE (Trench)

Constraints from the Squid palette profile (`palette-profile.json`) and manifest (`app-preview-manifest.json`):
- The tentacle role is "one compact, grouped tentacle bundle; no radial spread".
- The existing Squid base is mandated, and the Octopus palette is reused.
- Manifest status: `candidate-preview-only; deep forms still require morphology refresh`. Mid and Trench are `candidate-refresh-pending`.
- Source files and manifest hashes are unchanged.

| Stage | Score | Visual evidence |
|---|---|---|
| Base | 8 | Preserved Squid base. Clear squid: angled mantle, rear yellow fins, one compact blue tentacle bundle with yellow tips, large eye. Clean pixel art, palette consistent with the profile. |
| Midnight/Abyss | 5 | Pose is the same. Changes: dark striped mantle (new), longer and thicker tentacle bundle, deeper tone. The mantle reads somewhat stubbier and cuttlefish-like. The change is mostly pattern and tentacle length. It stays within the grouped-bundle rule and is a marginal pass. |
| Trench | 3 | Breaks the profile. The tentacles fan out and curl as separate loose arms, with two detached clubs and curled tips, which is exactly the "radial spread" the profile forbids. It now reads between squid, cuttlefish and octopus, and its curling and spreading arms echo the Octopus asset (`octopus-trench-256.png`). The mantle gets a wavy yellow fin frill and the body is larger and more detailed, which is a real escalation. But Mid→Trench is a large jump (IoU 0.41) and it is not a clean evolution of the Mid form. |

Squid-vs-Octopus identity: Base and Mid stay squid (grouped arms, mantle and fins). Trench drifts toward octopus-like arms. The original Octopus assets are unchanged (the octopus files were only viewed, not modified).

## Stage-specific regeneration prompt corrections

For the parent only. Nothing was generated.

Common to all prompts: same canvas, transparent background, outlined pixel art, 10–12 flat colours, hard edges, no antialiasing, no background and no text. Use the family's existing Base as the anchor. Keep the same role palette: primary, secondary, tertiary. Do not change the existing Base.

**Anglerfish — Trench.**
- Anchor on the Mid form, then escalate it clearly.
- Keep the dark deep-sea teal body and do not brighten it.
- Make the lure larger and glowing, with a visible light halo or two-tone esca.
- Make the jaw wider with two ranks of long, uneven fangs, and add a heavier underbite.
- Add scars or armoured ridge plates along the back, longer dorsal spines, and fins that taper into spikes.
- The silhouette should be visibly bigger and more menacing than Mid.
- Keep the same facing direction, so it reads as one lineage.

**Viperfish — Midnight/Abyss.**
- Keep Base identity: elongated body, huge fangs, forked tail.
- Add structural change: a longer, thinner dorsal ray with a luminous tip, a chin barbel, longer fangs that protrude past the jaw, and a deeper-set eye.
- Add a bioluminescent photophore line along the belly with visible dots.
- Subtly alter the posture, for example a slight body curve, so it is not the same silhouette as Base.

**Viperfish — Trench.**
- Advance beyond the new Mid.
- The jaw is hinged open wider with fangs that no longer fit in the mouth.
- The dorsal ray is much longer and ends in a glowing lure.
- Add a second photophore row and a luminous tail fringe.
- Make the body leaner and more skeletal.
- Make the silhouette clearly distinct from Mid at 256 px.
- Draw the sprite larger in the canvas (target about 150 px tall) so details read at card size.

**Siphonophore — Trench.**
- Build on the Mid form: same colony and stem, but evolve.
- Add a larger bell-shaped float, a battery of long stinging tentacles with glowing tips, and a second dangling tentacle layer.
- Make the zooid clusters bigger and more varied, with a bioluminescent teal glow.
- Break the thin diagonal line into a wider, more imposing silhouette, for example a long S-curve or branching.
- Match the Mid form's pixel scale.

**Cookiecutter Shark — Midnight/Abyss.**
- Make it a true intermediate between Base and the existing Trench.
- Shift from the Base's rounded head to a shark-like body: begin the swept dorsal fin and widen the tail.
- Enlarge the ring-toothed circular mouth, with more distinct teeth.
- Add a thicker, brighter collar and dark outlining.
- Keep the Base pose family.
- Aim for visible change at 256 px, not just darker shading.
- Leave room for the Trench to escalate beyond it.

**Squid — Trench.**
- Keep Squid identity: one elongated mantle with fins.
- Keep the **one compact grouped tentacle bundle**. No radial spread, no 8 separate curling arms, no octopus-style arm spiral.
- Retain Mid's striped mantle, and escalate with a larger, scarred mantle and a wider, more frilled yellow fin edge.
- Make the grouped bundle longer, thicker and heavier, with prominent clubs, large sucker rows (yellow tertiary) and hooked tips.
- Add a bigger, darker eye with a deep-sea glint.
- Keep the same facing direction and similar pose as Mid, so Mid→Trench reads as one continuous growth.
- Reuse the profile colours exactly. Do not reuse or modify any Octopus asset.

## Notes

- Status labelling in the gallery is honest. Cards are marked "Candidate preview · redraw pending", and the footer note says all twelve deep images are not accepted final art and Octopus assets are unchanged. Keep this until every family is accepted.
- In `index.html` the stage text "New native · palette-indexed export" is defined but never shown for candidates, because the candidate label overrides it. This is harmless.
- Review limits: I inspected the PNGs at 256 px, as served, plus the full-page capture. I did not run the page in a browser. Scores are my own visual judgement, supported by the simple pixel overlap and colour-difference figures noted above.
