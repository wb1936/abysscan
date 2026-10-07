# RD Mini creature comparison

Six original 64×64 PNGs: octopus and anglerfish in Fast Low Resolution, Classic, and Low Resolution. Same prompt per creature and seed 416 across all three styles. Transparent-background outputs; originals unchanged.

Open http://127.0.0.1:8771/index.html while the local server runs, or use `start-viewer.bat`. No CDN or external browser dependency. Images are enlarged with nearest-neighbor filtering; native downloads remain 64×64.

| Mini alias | Routed model | Per image | Two creatures |
| --- | --- | ---: | ---: |
| rd_mini__fast_low_res | RD Fast | $0.03 | $0.06 |
| rd_mini__classic | RD Plus | $0.06 | $0.12 |
| rd_mini__low_res | RD Plus | $0.06 | $0.12 |
| **Total** | | | **$0.30** |

Previous 2D study: $3.16. Combined credits: **$3.46 / $3.50**, leaving **$0.04 unspent**. No animations, paid retries or revisions in this batch. LLM token charges and earlier 3D experiments are not part of this credit total.

## Results

- Fast Low Resolution has the strongest chunky pixel shapes and brightest simplified blue-ring treatment.
- Classic is the smallest-looking, simplest icon treatment even on the same 64px canvas. It omits the anglerfish's identifying lure and much of the octopus detail.
- Low Resolution preserves the clearest anglerfish lure and richer shading; the octopus still simplifies the requested blue-ring markings.
- These are exploratory outputs, not anatomy-validated or approved production sprites.

`images/` holds all six raw provider files. `contact-sheet.png` is a nearest-neighbor 4× display comparison. `all-outputs.zip` includes every original, manifest, contact sheet, notes, browser viewer and Windows launcher. `manifest.json` records exact prompts, aliases, actual model routing, seed, alpha metadata, dimensions, byte counts and hashes. Provider outputs remain governed by applicable RetroDiffusion terms.

Client: `tools/retrodiffusion-mini-study.py`, reusing the reviewed 2D study helpers. It reads the prior ledger before each paid call, limits new gross reservations to the remaining original budget, persists idempotency and task data, refuses uncertain admissions, and does not print or embed the API key. Original 32-output study is unchanged.

Checks performed: all six native PNGs decoded and matched SHA-256/dimensions; six successful jobs and exact receipt costs; cumulative budget respected. Chrome loaded all six, confirmed 64px native sizes and comparison ordering, backdrop toggle, and no desktop overflow. Contact sheet and browser screenshot inspected. Ruff: zero diagnostics.
