# RetroDiffusion menu sprites

Six native 128×128 pixel-art sprites for the main-menu retro theme: the legend species that had no earlier family sprite (mimic octopus, sea lamprey, barreleye, cuttlefish, moray eel, gulper eel).

- **Route:** existing RetroDiffusion account via `tools/retrodiffusion-menu-legend.py` (reuses the reviewed helpers of the 2D study: free price check before every paid call, reservation ledger, idempotency key, no automatic retries, redirect refusal).
- **Style/model:** `rd_plus__retro` (routed model `rd_plus`), seed 416, 128×128, `remove_bg`, `bypass_prompt_expansion`.
- **Cost:** 6 × $0.06 = **$0.36** actual, $0.36 reserved, cap $0.60. One successful request per sprite; no failures, retries, credit purchases or provider switches.
- **Prompts, aliases, seeds, byte counts and SHA-256:** `manifest.json`. Quotes: `plan.json`. Accepted task ids and receipts: `jobs/`. Charges: `ledger.json`. Untouched provider bytes: `images/`.

| Output | SHA-256 (first 16) |
|---|---|
| images/legend-bec-01.png | d3b6d5d33c0bd58d |
| images/legend-card-fraud-01.png | 023fbb58e24a601c |
| images/legend-espionage-01.png | c9b53816d1f53c94 |
| images/legend-social-01.png | ac85f5e911ab05dc |
| images/legend-vulnerability-01.png | 42622bd69726012a |
| images/legend-wiper-01.png | fbd05b0ade2652e5 |

`tools/export-menu-legend-sprites.py` (offline) crops, re-centres and copies these, plus the existing family sprites and animation sheets, into `ui/abyss/pixel/` with source and output hashes in `ui/abyss/pixel/provenance.json`. Provider outputs are governed by RetroDiffusion account terms; no CC0 claim. These are exploratory art-direction sprites, not anatomy-validated.
