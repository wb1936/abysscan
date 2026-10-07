# Evolution stage animation: preparation (18 Retrodiffusion loops)

**Status: prepared, NOT ready to generate.** The live USD balance (`$1.39`) cannot fund the `$4.50` batch. Nothing paid, quoted, networked or generated has run. The user must fund the account manually before any paid command can pass its gate.

## Balance finding (preserved)

A live `GET /v2/inferences/credits` returned USD `balance: 1.39` (`credits: 50`). Credits are a separate unit and are not dollars. Required: 18 × `$0.25` = `$4.50` (published unit price). Shortfall: at least `$3.11`.

- The scripts refuse until a fresh live USD balance and the total of current `check_cost` quotes can fund the whole batch.
- No credit purchase, auto-refill, agent-funded top-up, partial batch, retry or provider switch exists in the code.
- After the user tops up, run `--quote` (free) first and read its `FUNDED` or `NOT FUNDED` line.

## Resumption note

The first run's async runner failed on its own status-file rename. The three files it had written were captured in `C:/Users/warcr/AppData/Local/Temp/animation-stage-partial-snapshot/` with SHA-256s. On resume, the plan file and the stage script were byte-identical to the snapshot. The exporter changed in one respect: five `Image.open(path)` calls now read bytes first, so no file handle is left open. No file was overwritten blindly. This resume made no API call, read no secret, and did not run `--quote`, `--pilot`, `--remaining` or `--export` against real outputs.

## Files created (new only)

| File | SHA-256 (final) |
|---|---|
| `tools/retrodiffusion-evolution-stages.py` | `f300ad1b72e70b3c7073de7f59f91374896643e18a1832805d3e259ba9667244` |
| `tools/export-evolution-stage-animations.py` | `4b10edc239eebec5d2b32ca51d0c899f9cb1b8191fa9c64cc82148e8f3833650` |
| `tests/test_retrodiffusion_evolution_stages.py` | `16c215c6720a72e98157146bac1b544fb1af34095c093c99c45d3b5e705744bb` |
| `ocean-style-prototypes/codex-creature-depth-evolution/animations/iteration-01/plan.json` | `148d9d3715c8b7722ea523521b95ec15c70a49dffb9f572b8689855ffe35a36f` |
| `docs/evidence/evolution-animation-stage-preparation.md` | this file |

`iteration-01/` holds only `plan.json`. No empty or metadata files were needed. The pinned depth manifest is unchanged: `2828e367…bdf51`. The legacy Retrodiffusion scripts, plans, ledgers and assets, the grid, main menu, six-style viewer, profile backend, Octopus files and the unrelated desktop-parity files were not touched. Stdlib + Pillow only. No git command ran.

## Plan: 18 loops, 30 mappings

Forms: anglerfish, viperfish, siphonophore, isopod-host, cookiecutter, squid. Stages: `base-rich`, `midnight-abyss`, `trench`.

- Inputs are `depth-colors/morphology/{form}-{stage}-128.png` (128×128 RGBA), each pinned by the SHA-256 in `depth-color-manifest.json`. The plan stores that hash plus the hash of the composited RGB upload pixels.
- Depth to stage: Sunlight and Twilight use Base, Midnight and Abyss use Mid, Trench uses Trench. That gives 3 masters per family and 30 variants.
- Squid uses only `squid-*` sources. The word `octopus` appears nowhere in the plan (checked in code and tests). Squid Base (`squid-base-rich`) is the single pilot.
- Request body: `rd_advanced_animation__custom_action`, 128×128, `num_images: 1`, `frames_duration: 8`, `remove_bg: true`, RGB upload composited on `#243b4b`, seeds `7100 + 97×index` (18 unique, deterministic).
- Prompts (18 unique, 824 to 963 characters): each is the exact anatomy of that accepted sprite, written after viewing all 18 sources, plus a per-family restrained motion line and a shared clause. The shared clause requires the exact silhouette, anatomy and facing, no redesign, no species substitution, no limb or fin changes, small centered motion, no camera movement, rotation, zoom, scene, text or particles, a return to the start pose, and a transparent background.
- Estimate: `$4.50`, equal to the cap. Live `check_cost` quotes are authoritative, and the plan is re-derived from the sources and compared before every command.

## Script commands

`tools/retrodiffusion-evolution-stages.py`

| Command | Network | Effect |
|---|---|---|
| `--prepare` | none, no secret | Writes `plan.json`. Refuses to overwrite. |
| `--validate` | none, no secret | Rebuilds the plan from pinned sources and compares it with `plan.json`. |
| `--quote` | free | 18 `check_cost` POSTs plus one credits GET. Never generates. Writes `quotes/quote-*.json`. Exit 2 if over estimate, over cap or balance below total. |
| `--pilot --authorized-cap-usd 4.50` | paid | One Squid Base call. Needs the funded whole batch. |
| `--remaining --authorized-cap-usd 4.50` | paid | 17 sequential calls. Needs a hash-bound pilot QVL acceptance. |

Guards for each paid call:
- Exact `--authorized-cap-usd 4.50`, checked before any request.
- A fresh quote per call, never above the planned `$0.25`, and not above the quote taken at the start of the run.
- Gross reserved plus the remaining quotes must not exceed `$4.50`. Reservations are never refunded in the arithmetic.
- The live USD balance must cover the entire unsubmitted plan. `--pilot` therefore requires the full `$4.50`.
- `admission.json` (with the idempotency key) and the ledger reservation are written durably before the POST.
- Output paths use exclusive create. A run lock refuses concurrent runs.
- Any failed call, failed task, failed output gate or charge above the quote stops all later submissions.
- A POST that errors or returns no usable task id writes `ambiguous.json` and raises. It is never retried or auto-recovered. Later runs refuse until the user reconciles it in API Activity.
- Polling a known task is allowed and never POSTs.
- Errors redact the key and long base64-like runs. Server JSON is sanitised before saving. Image payloads and signed URL queries are not written. `--prepare`, `--validate` and the tests never read the key file.

Exporter `tools/export-evolution-stage-animations.py` (`--check` reports readiness and writes nothing; `--export` writes). It has no network or secret code. It refuses until all of these hold:
- the plan is valid and the ledger and masters manifest belong to it;
- 18 native masters match their recorded hashes, with no failures and no recorded charge missing;
- a passing, hash-bound pilot QVL record exists and a passing final QVL record exists, both with `overall > 8.0`;
- `exports/` does not exist.

It then applies provisional gates pinned in the plan: 128 px size, 6 to 16 frames, margin, one clip-wide integer shift, area ratio, silhouette IoU, and colour distance to the source palette. A failing master is preserved and nothing is written. It builds forward-and-back playback from real native poses only (`2N−2` frames, no interpolation, no per-frame reframing), then maps each source colour one to one to the matching accepted depth still's colour. It writes 30 indexed GIFs at 128 and at nearest-neighbour 256, sprite sheets at both sizes, an `export-manifest.json` with hashes, and 7 review aids (contact sheet and 6 per-family sheets). The manifest status is `candidate`, qvl `pending-export-review`.

QVL record schema (`evolution-stage-qvl-v1`) is defined by this tool, not by any prior file. The pilot record binds `plan_sha256`, `loop_id` and `native_sha256`. The final record binds `plan_sha256`, `masters_manifest_sha256` and all 18 master hashes. Nothing writes these records. A reviewer must create them.

## Tests and checks (offline, all API calls mocked)

| Command | Result |
|---|---|
| `python -W error::ResourceWarning -m unittest tests/test_retrodiffusion_evolution_stages.py` | **OK, 64 tests, about 18 s** |
| `python -m unittest tests/test_retrodiffusion_2d_budget.py tests/test_retrodiffusion_animation_budget.py` | OK, 10 tests |
| `python -m unittest tests/test_evolution_depth_colors.py` | OK, 28 tests |
| `python tools/build-evolution-depth-colors.py --check` | passed, `failures: []` |
| `python tools/retrodiffusion-evolution-stages.py --validate` | VALID (offline) |
| `--prepare` twice | first wrote the plan; second refused to overwrite (first in the earlier run, second also covered by tests) |

Each new test patches `urlopen`, `OpenerDirector.open` and `read_key` to fail, so any network or secret access fails the test. The 64 tests prove the following:

- **18 and 30 mappings:** unique ids, seeds and prompts; 3 stages per family; the depth to stage map; inputs equal the pinned 128 sources; the body shape and RGB `#243b4b` upload; Squid never Octopus; the on-disk `plan.json` equals a fresh build.
- **`--prepare` is offline:** no request, no key read, nothing but `plan.json` written, and overwrite refused.
- **Authorization:** missing, `4.51`, `5` or non-numeric caps make no call.
- **Quotes and balance:** `--quote` makes exactly 18 `check_cost` POSTs plus 1 credits GET and no paid POST. It reports `$1.39` as NOT FUNDED and ignores `credits: 50`.
- **Low-balance refusal:** both `$1.39` and `$4.499999` refuse the pilot with no POST, no admission and no ledger.
- **Cost caps:** a price above `$0.25`, a quote total above the cap, and a gross cap reached through other reservations all refuse.
- **Pilot:** exactly one paid POST. `admission.json`, the idempotency key and the ledger reservation exist on disk before that POST. It never repeats once complete.
- **No retries:**
  - An ambiguous POST leaves `ambiguous.json` and one POST only. A rerun makes zero calls, not even a quote.
  - A failed task is never retried.
  - An overcharge stops the batch, with the output preserved.
  - A non-animated output is preserved and stops the run.
  - A mid-run price rise stops before the next submission.
- **`--remaining`:** refused without a pilot or QVL, and with unbound or failing QVL records (hash, plan, score, status, scope, loop id changed). It refuses a modified pilot master and low balance (`$4.00` against `$4.25`). When funded it makes 17 sequential calls. Each is directly preceded by that loop's fresh quote and a credits read and followed by its task poll.
- **No base64 or token in logs:** none in files, stdout or stderr, and no 200-character base64-like run anywhere. Sanitiser, HTTP and URL error redaction, and redirect refusal are also covered.
- **Exporter fixtures (synthetic test fixtures only, written to temp dirs):**
  - It refuses without masters, with only the pilot, with unbound or failing QVL, with master failures, and with an existing `exports/`.
  - A master failing the gates is preserved and nothing is exported.
  - A fixture export gives 30 variants, 120 loop files and 7 review aids, with exactly 3 masters per family.
  - Sunlight and Twilight share a native hash and alpha, as do Midnight and Abyss.
  - Palettes are drawn from the matching accepted depth still.
  - Alpha is binary and transparent pixels are `(0,0,0,0)`; the frame order is forward and back; there is a common clip shift.
  - The 256 files equal nearest-neighbour 2× of the 128 files; sprite sheet sizes are correct; every recorded hash matches.
  - The masters and the depth manifest are unchanged.
  - A second export refuses to overwrite.
- **Hygiene:** imports are stdlib + Pillow only, and the exporter contains no network or key code.

## Residual risks

- **Funding:** generation is blocked until the user funds the balance. A passing `--quote` is the first thing to check after a top-up.
- **Paid-admission uncertainty:** an ambiguous POST can only be reconciled by hand in API Activity. The reservation stays counted, so the capped gross may block the rest of the batch. This is deliberate.
- **Quote vs. charge:** the quote and `--pilot` make separate `check_cost` calls. Prices can move between them. The code refuses any rise but cannot prevent a provider charge above its quote after admission. It stops after the first such charge.
- **Gates are provisional:** the exporter thresholds (shift, area, IoU, colour distance) were not calibrated on real provider output. They could reject a good loop or pass a poor one. The exporter's tests used synthetic one-pixel-shift fixtures, not provider media. The final QVL and visual review must judge real masters.
- **Provider output form:** the code assumes a single GIF per request (`base64_images` or an HTTPS URL). The legacy flow used the same shape. A different live reply shape would stop the run after the charge, with the evidence preserved.
- **Prompts:** the anatomy text was written from viewing the 18 sources at 3× zoom. It guides the provider and does not guarantee that anatomy survives. Fine detail (viperfish lure and barbels, squid suckers, siphonophore teeth) is fragile at 128 px, as the colour QVL also noted.
- **Pillow/zlib versions** affect PNG and GIF byte hashes. Determinism was checked on Python 3.11.4 / Pillow 12.2.0 only.
- The video policy file (`~/.brain/instructions/video-generation.md` and `references/video-production.md`) was read. It bars paid calls without approval and local video models, and it does not apply further to this still-sprite preparation.
- Not run: any live call, `desktops-e2e`, and the node suite (no JS, desktop or grid file was touched).

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Stage script, exporter, plan.json, 64 offline tests and this report exist; 64 new + 10 budget + 28 depth tests pass; generation is documented as blocked by the $1.39 vs $4.50 balance."
    }
  ],
  "changedFiles": [
    "tools/retrodiffusion-evolution-stages.py",
    "tools/export-evolution-stage-animations.py",
    "tests/test_retrodiffusion_evolution_stages.py",
    "ocean-style-prototypes/codex-creature-depth-evolution/animations/iteration-01/plan.json",
    "docs/evidence/evolution-animation-stage-preparation.md"
  ],
  "testsAddedOrUpdated": [
    "tests/test_retrodiffusion_evolution_stages.py"
  ],
  "commandsRun": [
    {"command": "python -W error::ResourceWarning -m unittest tests/test_retrodiffusion_evolution_stages.py", "result": "passed", "summary": "64 tests OK"},
    {"command": "python -m unittest tests/test_retrodiffusion_2d_budget.py tests/test_retrodiffusion_animation_budget.py", "result": "passed", "summary": "10 tests OK"},
    {"command": "python -m unittest tests/test_evolution_depth_colors.py", "result": "passed", "summary": "28 tests OK"},
    {"command": "python tools/build-evolution-depth-colors.py --check", "result": "passed", "summary": "failures: []"},
    {"command": "python tools/retrodiffusion-evolution-stages.py --prepare / --validate", "result": "passed", "summary": "18 loops, 30 variants, $4.50 estimate; second --prepare refused overwrite; --validate offline OK"},
    {"command": "python tools/retrodiffusion-evolution-stages.py --quote / --pilot / --remaining, exporter on real outputs", "result": "not-run", "summary": "forbidden: no API call, no quote, no generation"}
  ],
  "validationOutput": [
    "plan.json sha256 148d9d37...a36f valid offline; depth manifest sha256 2828e367...bdf51 unchanged",
    "iteration-01/ contains only plan.json; no media, ledger, jobs or exports created",
    "mocked low balance $1.39 and $4.499999 refuse before any paid POST; no admission or ledger written"
  ],
  "residualRisks": [
    "Generation blocked until user funds the account: live USD balance $1.39 vs $4.50 needed",
    "Exporter gates are provisional and untested on real provider output",
    "Ambiguous paid admissions need manual API Activity reconciliation by design",
    "Provider charge after admission could exceed its quote; code stops after the first such charge",
    "Unverified live reply shape beyond the legacy single-GIF pattern",
    "Byte hashes depend on Pillow/zlib versions"
  ],
  "noStagedFiles": true,
  "diffSummary": "Five new files (stage script, exporter, test module, plan.json, this report); no existing file modified; not a git repo.",
  "reviewFindings": [
    "no blockers; exporter edited once on resume (file handles) and re-tested"
  ],
  "manualNotes": "Resumed from the partial snapshot; stage script and plan.json were byte-identical to it. No network, secret read, quote, media generation, --pilot, --remaining or real-output export occurred. The legacy animation files and desktop-parity files were not touched."
}
```
