# RetroDiffusion ocean 2D study

32 original outputs for octopus and anglerfish, generated under the user's $3.50 credit cap.

**Actual successful charges: $3.16. Gross admissions reserved: $3.16. Remaining authorized budget: $0.34, unspent.**
No failed requests, paid retries, or revisions. Credit usage is specific to this study, not the earlier 3D experiments or LLM token charges.

## Open and download

- Browser gallery: http://127.0.0.1:8770/index.html while the local server is running.
- Windows launcher: `start-viewer.bat`. Localhost-only server; no remote deployment.
- `all-outputs.zip`: all 30 original PNGs, both original animated GIFs, manifest, contact sheet, these notes, gallery and Windows launcher.
- `contact-sheet.jpg`: overview of all 32 results; GIFs are represented by their first frame.
- `images/`: untouched provider output bytes. All outputs are 256×256.

The gallery filters by creature and direction/type, switches light/dark checkerboard backdrops and smooth/pixel display, and exposes full results, prompts and individual downloads. It uses no external scripts or CDN.

## Test matrix

| Direction/type | Provider preset | Outputs | Cost |
| --- | --- | ---: | ---: |
| Minimal silhouettes | rd_fast__1_bit | 4 | $0.12 |
| Layered paper-cut | rd_pro__simple | 4 | $0.72 |
| Soft watercolor | rd_plus__watercolor | 4 | $0.24 |
| Retro pixel art | rd_plus__retro | 4 | $0.24 |
| Scientific field guide | rd_pro__painterly | 4 | $0.72 |
| Atmospheric screen print | rd_plus__textured | 4 | $0.24 |
| Character turnaround | rd_plus__character_turnaround | 2 | $0.12 |
| Reference-guided pose sprite sheet | rd_pro__spritesheet | 2 | $0.36 |
| Palette-constrained img2img | rd_plus__default | 2 | $0.12 |
| Advanced idle GIF | rd_advanced_animation__idle | 2 | $0.28 |
| **Total** | | **32** | **$3.16** |

Each of six directions has two variations per creature. Each additional generation type has one result per creature. The original directions came from `ocean-style-prototypes/README.md` and `creature-generation-brief.txt`; none of the older 30 backgrounds or creature overlays were replaced.

All six directions are pixel-art interpretations. RetroDiffusion does not exactly reproduce the earlier full-resolution vector-like, watercolor, paper-cut, scientific ink or screen-print artwork. Provider presets were selected as approximations and prompts supplied the requested art direction.

## Visual findings and limitations

- Field guide provides the clearest fine engraved-line treatment, especially for anglerfish.
- Paper-cut provides the strongest flat, graphic shapes, although the results are closer to flat pixel illustrations than layered physical paper.
- Watercolor and screen-print remain noticeably pixel-art-like; the latter does not strongly reproduce the original halftone-print direction.
- Both GIFs contain eight distinct frames. These are actual animated outputs, not GIF wrappers around a single still.
- **28/32 outputs have alpha transparency. All four 1-bit silhouette results are opaque**, despite requesting background removal. They are preserved and correctly labelled, not silently edited into transparent assets.
- Turnarounds and pose sheets are exploratory provider output, not production-ready frame coordinates or guaranteed consistent animation frames. Sprite extraction and cleanup were not performed.
- Some variations simplify species anatomy or markings. No anatomical fidelity guarantee or independent art review is claimed.
- The palette-constrained anglerfish is very dark on the navy backdrop; use the light backdrop to inspect it.

Suggested starting points for the menu: paper-cut for clean readable shapes, field-guide for scientific atmosphere, and retro pixel art with the idle GIFs when animation matters.

## Provenance and spending guard

`manifest.json` records every original path, exact prompt, model/style, seed, dimensions, alpha range, frame count, byte count, SHA-256, and spending totals. `ledger.json` retains per-job checked reservations and actual successful charges. `plan.json` holds all live free estimates. `jobs/` retains accepted task ids and API results for recovery; those files are not included in the ZIP. No API key is written into outputs or served browser code.

Client: `tools/retrodiffusion-2d-ocean-study.py`. It refuses API redirects, uses integer microdollar accounting, reserves costs before submissions, persists idempotency, refuses uncertain paid admissions on restart, and does not recycle failure refunds into new paid calls. Live price increases beyond the plan or total gross reservations above $3.50 stop further submissions. Provider billing still depends on honoring its checked quotation; here every successful receipt matched its estimate exactly.

A missing source for one creature does not block unrelated dependencies; ordinary exceptions package completed outputs. A forced process termination can bypass packaging. `python tools/retrodiffusion-2d-ocean-study.py package` rebuilds the contact sheet and ZIP without API calls.

Provider outputs are governed by applicable RetroDiffusion account terms; no CC0 claim is made for them.

## Checks performed

- 32/32 files decoded; SHA-256 and 256×256 dimensions checked against manifest.
- 20 successful jobs; zero failures; receipts and gross reservation ledger both equal $3.16, below $3.50.
- Both GIFs: eight distinct decoded frames.
- Seven offline budget/recovery tests passed, without reading secrets or making API requests.
- Python Ruff: zero diagnostics. JavaScript syntax check passed.
- Chrome decoded all 32 images. Subject filters show 16 each; six style filters show four each; four generation-type filters show two each.
- Modal preview and backdrop toggle worked. Desktop and actual 390px mobile viewport had no horizontal overflow.
- Contact sheet and desktop gallery screenshot visually inspected.

No main-app or ocean-menu integration changed.
