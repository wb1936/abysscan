# Evolution animation stage: independent code and security review

Reviewer: Sonnet 5.5, fresh and read-only. Scope: the preparation described in `docs/evidence/evolution-animation-stage-preparation.md`. No API call, secret read, media generation, source edit or resume of the failed runner occurred. Probes ran only as throw-away scripts in `/tmp/probe`, using the project's own mocked `FakeApi` and temp directories.

**Review verdict: BLOCK**

One P1 breaks a stated cost-safety guarantee (a rerun continues after an overcharge or output-gate stop). Everything else is P2 or informational. The fix is small and local; after it, I expect `PASS WITH NOTES`.

## Verified facts

| Item | Result |
|---|---|
| SHA-256 of 4 deliverables and depth manifest | All match the report: stage script `f300ad1b…`, exporter `4b10edc2…`, tests `16c215c6…`, plan `148d9d37…`, manifest `2828e367…bdf51` |
| `plan.json` vs manifest | 18 loops and 30 variants. Each loop's `source_file` and `source_sha256` equal the manifest source, and the file on disk hashes to it. Each variant's `variant_sha256`, `variant_file`, `depth` and `loop` equal the manifest variant. |
| Depth to stage | Sunlight and Twilight map to Base, Midnight and Abyss to Mid, Trench to Trench. This matches the builder's `DEPTHS` tuple. Every form has 5 variants and 3 loops, so 30 variants. |
| Squid vs Octopus | Sources are `morphology/squid-*-128.png` only. The string `octopus` is absent from the plan (checked by code and by my own parse). `build_plan` and `plan_problems` also reject it. |
| Sources | All 18 are 128×128 RGBA with binary alpha (`{0,255}`) and 10–12 opaque colours. None equals the `#243b4b` upload backdrop, so compositing cannot erase sprite pixels. |
| Seeds and prompts | 18 unique seeds (`7100+97·i`) and 18 unique prompts, 824–963 characters, under the 1100 cap. |
| Tests | `python -W error::ResourceWarning -m unittest tests/test_retrodiffusion_evolution_stages.py`: 64 tests OK (18.5 s). `test_evolution_depth_colors` plus the two budget suites: 38 tests OK. |
| Directory state | `animations/iteration-01/` still holds only `plan.json`. No ledger, jobs, masters, quotes or exports exist. |
| Report claim "five `Image.open` calls read bytes first" | Correct for the exporter (lines 98, 114, 194, 198, 232). |
| Not verifiable offline | The `$1.39` USD balance, the `$0.25` published unit price and the `credits` vs USD distinction. These come from the earlier live read and the provider's docs. I treat them as reported, not verified. |

Incidental: running the tests refreshed `tools/__pycache__` and `tests/__pycache__` bytecode files. No source file changed.

## Findings

### P1

**P1-1. A rerun continues submitting after an overcharge or failed output gate.** `tools/retrodiffusion-evolution-stages.py`, `finish()` and `run()` / `job_state()`.

- `finish()` appends the master to `masters["masters"]` first, then appends to `masters["failures"]` and raises for (a) a non-GIF, wrong-size or single-frame output, and (b) a charge above the quote or the cap.
- On the next `--remaining` run, `job_state()` returns `"complete"` for that loop (it only looks at `masters["masters"]`). `run()` refuses only `failed` and `ambiguous` states. It never reads `masters["failures"]`. So the stop is per-process only.
- Probe (`FakeApi`, `charge_by_seed[second] = 0.26`): the first run stopped after 2 POSTs with `failures: ['anglerfish-midnight-abyss']`. The rerun made **15 more paid POSTs** and was stopped only by the final loop's cumulative-cap check. `--pilot` has the same gap: after a pilot overcharge or bad output, a QVL record that someone writes still unlocks `--remaining`, and `require_pilot_acceptance()` does not look at `failures` either.
- This contradicts the report ("Any failed call, failed task, failed output gate or charge above the quote stops all later submissions"). `test_overcharge_stops_later_submissions` only covers the first run.
- Fix: in `run()`, refuse if `masters["failures"]` is non-empty, or make `job_state()` return `"failed"` when the loop has a failures entry or `charge > reservation`. Add a rerun test for both the overcharge and the non-animated-output cases. Also refuse in `require_pilot_acceptance()` when the pilot has a failures entry.

### P2

**P2-1. Fresh pre-POST balance check in `submit()` does not cover the whole plan for `--pilot`.** `run()` builds `later` as the quotes of loops with a higher index than the current one. The pilot (`squid-base-rich`) is index 15, so its per-call check is `balance ≥ quote + 2 loops` (about `$0.75`). Probe: credits returning `4.50` for the batch check and `0.80` afterwards still posted the pilot. The whole-plan check does run once, seconds earlier, in `run()`, so the practical window is small. The report's wording ("`--pilot` therefore requires the full `$4.50`") is true of the batch check only. Fix: for the pilot, pass `later` as the sum of all other unsubmitted quotes, or re-check `balance ≥ sum(all scope quotes)` before the pilot POST. Add a test whose credits reply drops between the batch read and the submit read.

**P2-2. Zero headroom and no reconciliation path.** The cap equals the estimate (18 × `$0.25` = `$4.50`). Any reservation that is not completed, including a definite HTTP 4xx treated as ambiguous in `submit()` (`except Exception`), makes `committed + total > CAP` for every later run, so the batch can never finish. The code offers no tool to mark an ambiguous job as reconciled; the user must hand-edit state. The report discloses the intent but not that no supported unblock exists. Consider a documented, authorised "reconcile" step or a plan note that a stuck reservation ends the batch.

**P2-3. Exporter fails hard on legitimate native GIFs with adjacent duplicate frames.** `encode_gif()` raises `GIF encoder merged frames` when Pillow merges identical consecutive frames. I confirmed this in isolation (3 frames with a duplicate pair saved as 2). The gates only require `unique_frames ≥ 2`, so a held pose passes the gates and then blocks the export. The failure is safe (nothing is written, because encoding happens before the first write) but would stall the pipeline. The legacy exporter had the same encoder note. Consider recording a merged-duration alternative or stating the limit in the report.

**P2-4. Exporter write phase is not atomic.** `export()` creates `exports/`, then writes 120 loop files, 7 aids and the manifest with `write_new`. A mid-write error (disk full, antivirus lock) leaves a partial `exports/` that the readiness check then refuses to overwrite. Write to a temp sibling and rename once, or document manual cleanup.

**P2-5. Exporter gates and palette mapping are untested on non-synthetic colour drift.** `synthetic_masters` builds frames from the exact source palette, so nearest-colour distance is always 0. `area_ratio`, `iou_min`, `mean_colour_distance_max`, `far_colour_*` and `shift_max_px` are never exercised individually, and only one "drift" fixture (a plain rectangle) exercises failure at all. The thresholds are disclosed as provisional, but tests cannot tell if a gate is mis-wired. Add one test per gate with a fixture that fails only that gate, and one with small colour noise that must still pass.

**P2-6. `collect()` via `output_urls` is untested and has loose edges.** Tests patch `urlopen` to fail, so the download branch never runs. In the code: `response.read(20_000_000)` silently truncates larger bodies (the later GIF check may or may not catch it); the download uses the default opener, so redirects and non-API hosts are followed (no secret is sent, so this is not a leak); a malformed URL entry raises `KeyError` or `TypeError` rather than `RuntimeError`, giving a traceback after the charge. The state recovers on rerun, so this is robustness, not safety.

**P2-7. Ledger charge consistency is not checked by the exporter.** `readiness()` checks that a charge exists for every loop and that sums stay under the cap, but not that each charge is at most its reservation or at most `UNIT`, and it does not require a reservation per loop. The stage script enforces this at run time and records a failure, so P1-1's fix will largely close this; still, the exporter should not trust the ledger shape (`ledger["actual_charges"]` raises `KeyError` on a malformed file).

**P2-8. Minor input handling.**
- `task_id` is validated when received, but `finish()` reuses the value read back from `accepted.json` without re-validating. `sanitize()` can also replace a 120–128 character id with `[omitted]` (the regex permits up to 128 characters). Real ids are short UUID-like strings, so this is theoretical.
- `quote_command` names its output `quote-<second>.json` with `write_json_new`, so two quotes inside one second fail with "Output exists". This is harmless but surprising.
- `build_opener` honours proxy environment variables, so the key travels through any configured proxy. The legacy script behaves the same.

**P2-9. Prompt anatomy: reviewed against pixels, accurate with two soft spots.** I viewed 8 of the 18 sources (all three squid stages, viperfish base, cookiecutter trench, isopod base, siphonophore trench, anglerfish trench). Left-facing direction, jaw teeth, orange lure and spines, one-float siphonophore chain, and the squid's blue ruffle plus two long tentacles match the text. Soft spots: the brown isopod inside the host's mouth is not distinguishable at 128 px, and the cookiecutter reads closer to horizontal than "diagonal down to the right". Fine detail (suckers, barbels, teeth) is fragile, as the report says. The prompt length limit of the provider is unknown; the 18 free `check_cost` quotes use the full body and would surface a rejection before any paid call.

### Informational (no change required)

- The new tool has an independent `$4.50` ledger; unlike the legacy `retrodiffusion-creature-animation.py` it does not bind to prior studies' reservations (`baseline()`). That matches the stated fresh authorisation.
- The `Idempotency-Key` header is sent as in the legacy scripts; whether the provider honours it is not verifiable here. The design does not rely on it, because ambiguous admissions are never retried.
- The QVL schema is entirely tool-defined and hash-bound; `overall` is a reviewer-supplied number with no per-criterion evidence. Acceptable as a human gate.

## Requested review points

**Mappings, hashes, forms and stages.** Pass. See the table above. The plan is re-derived from sources and compared on every command (`verify_plan`), so a changed source, manifest or constant stops generation. A removed `variants` stage field is not an issue: stage is derived from `depth`.

**Prompt anatomy.** Pass with P2-9. Each prompt is `ANATOMY[form, stage] + MOTION[form] + COMMON`, with the exact-silhouette, no-redesign, no-substitution, centred, return-to-start and transparent-background clauses (tested). Squid prompts name only squid anatomy.

**128 RGB upload and alpha.** Pass. `upload_rgb_image` pastes the RGBA source with its own alpha mask on `#243b4b`, PNG-encodes as `RGB`, 128×128. The plan stores the SHA-256 of the raw upload pixels, and `body_for` recomputes it before every quote and POST. Source alpha is binary, so no blended edge pixels exist. Same construction as the legacy `retrodiffusion-creature-animation.py` (RGB 128, `#243b4b`, `remove_bg`, `frames_duration: 8`).

**Cost cap and fresh checks.** Pass with P2-1 and P2-2. Exact `--authorized-cap-usd 4.50` is checked before any file or network access. Integer-microdollar money rejects NaN, bool, negatives and sub-microdollar values. Each paid call has a fresh quote, a price-rise refusal against both the plan and the run-start quote, a fresh USD balance (the `credits` field is ignored), and a gross-reservation check that never refunds. Whole-batch funding is checked before any submission.

**No partial batch, top-up, retry or fallback.** Mostly pass. There is no purchase, refill, retry loop or provider switch anywhere in the code; only `wait_task` retries free GETs (5 consecutive errors). The "no partial batch" intent holds at admission time, but P1-1 shows a rerun can keep spending after a stop.

**Durable idempotency and reservations before POST.** Pass. `admission.json` (exclusive create, fsynced) and the ledger reservation (`os.replace`) are both written before the POST; the tests assert this from inside the mocked POST. A crash after admission and before `accepted.json` leaves a state that `job_state()` classes as ambiguous.

**Ambiguous and failure handling.** Pass for ambiguous POSTs, failed tasks and unusable task ids (all stop, later runs make zero calls, no recovery). Gap: overcharge and output-gate failures (P1-1).

**Output non-overwrite.** Pass. Masters, admissions, accepted/failed/ambiguous markers, quotes and exports all use exclusive create. An output file without a manifest entry stops the run. `replace_json` is used only for mutable state (ledger, masters manifest, `task.json`).

**No token or base64 leaks.** Pass. `admission.json` stores a body hash, never the body. `sanitize()` strips `base64_images`, `input_image`, `input_palette`, `reference_images`, signed URL queries and long base64-like runs. HTTP errors are redacted with the key. The test scans every JSON file plus stdout and stderr for the token, the upload base64, the output base64 and any 200+ character run. The key file is read only inside `request()`.

**Offline modes avoid secrets and network.** Pass. `--prepare`, `--validate` and the exporter never reach `request()` or `read_key()`. Tests patch `urlopen`, `OpenerDirector.open` and `read_key` to fail, and assert only `plan.json` is written by `--prepare`. The exporter's text contains no `urllib`, `request(`, `read_key` or `Idempotency` (tested).

**Exporter readiness and fidelity.** Pass with P2-3 to P2-5 and P2-7. It refuses without 18 hash-matching masters, an empty `failures` list, recorded charges, a passing pilot QVL bound to the pilot's native hash, a passing final QVL bound to the masters manifest hash and all 18 master hashes, and a missing `exports/`. Palette: exact one-to-one source→depth colour map taken from the pinned still pair, checked to be injective and alpha-identical. Motion: native poses only, one clip-wide integer shift, forward-and-back order `0..N-1, N-2..1`. Alpha: thresholded to binary at 128, transparent pixels `(0,0,0,0)`, round-trip GIF check against expected RGBA. No interpolation or per-frame reframing.

**Tests cover the claims.** Mostly. 64 tests cover the plan, authorisation, quote, balance, cap, ambiguity, failed task, overcharge (first run only), QVL binding, redaction, exporter outputs and idempotent hygiene. Missing: rerun after overcharge or bad output (P1-1), pilot-time balance drop (P2-1), per-gate exporter fixtures (P2-5), the `output_urls` branch (P2-6), a mid-batch balance drop, and duplicate-frame native GIFs (P2-3).

**Report accuracy.** Accurate on hashes, test counts, commands, the file list and the `$1.39` vs `$4.50` blocker (the balance itself is as reported, unverified here). Two statements need correcting after the P1 fix or in the text: "Any … failed output gate or charge above the quote stops all later submissions" (true only within one process today), and "`--pilot` therefore requires the full `$4.50`" (true of the batch check, not the per-call re-check).

## Residual risks after this review

- Generation is blocked by funding (reported `$1.39` vs `$4.50`); that is unchanged and correct.
- Until P1-1 is fixed, do not run `--pilot` or `--remaining` with a funded balance.
- Exporter thresholds remain uncalibrated against real provider output.
- Any ambiguous admission or stuck reservation permanently blocks completing the batch under a zero-headroom cap.

Review verdict: BLOCK

```acceptance-report
{
  "criteriaSatisfied": [
    {
      "id": "criterion-1",
      "status": "satisfied",
      "evidence": "Review written to docs/evidence/evolution-animation-stage-code-review.md with P1/P2 findings, file/function evidence, mocked-probe results, and a verdict."
    }
  ],
  "changedFiles": [
    "docs/evidence/evolution-animation-stage-code-review.md"
  ],
  "testsAddedOrUpdated": [],
  "commandsRun": [
    {"command": "python -W error::ResourceWarning -m unittest tests/test_retrodiffusion_evolution_stages.py", "result": "passed", "summary": "64 tests OK"},
    {"command": "python -m unittest tests/test_evolution_depth_colors.py tests/test_retrodiffusion_2d_budget.py tests/test_retrodiffusion_animation_budget.py", "result": "passed", "summary": "38 tests OK"},
    {"command": "python /tmp/probe/probe_test.py (mocked FakeApi, temp dirs, outside repo)", "result": "passed", "summary": "Confirmed P1-1 (15 further POSTs on rerun after overcharge) and P2-1 (pilot posted with fresh balance 0.80); resume-by-poll works"},
    {"command": "python inline Pillow check of adjacent duplicate GIF frames", "result": "passed", "summary": "3 frames with a duplicate pair saved as 2 frames (P2-3)"},
    {"command": "sha256sum of deliverables and depth manifest; python parse of plan.json vs manifest", "result": "passed", "summary": "All hashes match report; 18 loops, 30 variants, no octopus, sources binary alpha 128x128 RGBA"}
  ],
  "validationOutput": [
    "64 stage tests OK; 38 related tests OK",
    "animations/iteration-01 still contains only plan.json",
    "No API call, secret read, quote or generation performed"
  ],
  "residualRisks": [
    "P1: rerun after overcharge or output-gate failure continues paid submissions (stage script run()/job_state()/finish())",
    "P2: pilot per-call balance check covers only suffix loops; zero cap headroom with no reconcile path; exporter hard-stops on adjacent duplicate GIF frames, is non-atomic, and gates are untested per-gate",
    "$1.39 balance and $0.25 unit price are as reported, not independently verified"
  ],
  "noStagedFiles": true,
  "diffSummary": "One new file: this review. No source, plan, test or media file edited. Test runs refreshed __pycache__ bytecode only.",
  "reviewFindings": [
    "blocker (P1): tools/retrodiffusion-evolution-stages.py run()/job_state()/finish() - rerun after overcharge or failed output gate does not stop; masters['failures'] never read before submitting",
    "P2: submit() balance check for --pilot uses suffix-only 'later'",
    "P2: zero headroom cap and no reconcile path for stuck reservations",
    "P2: export encode_gif() fails on adjacent duplicate frames; export write is non-atomic; per-gate tests missing; output_urls branch untested; exporter ledger shape unchecked"
  ],
  "manualNotes": "contact_supervisor was not available in this runtime, so no progress update was sent. Probes ran as scripts in /tmp/probe using the project's own mocked FakeApi against temp dirs; nothing was written under the repo except this review file."
}
```
