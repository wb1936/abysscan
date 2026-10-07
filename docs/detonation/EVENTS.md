# Job event stream contract

`GET /api/jobs/<id>/events` (SPEC §4.2) sends server-sent events. Every event has an increasing integer `id` (for `Last-Event-ID` replay), an `event:` name, and a JSON `data:` object. The job page, the replay and the tests use only these events.

| `event` | `data` | When |
|---|---|---|
| `stage` | `{stage, at, attempt?}` — `stage` is a SPEC §5.1 state (`received`, `typed`, `queued`, `detonating`, `collecting`, `analysing`, `explaining`, `verdict`, `tearing_down`, `done`, `failed`) | Each state change. `attempt` is set for `analysing` |
| `typed` | `{detectedType, claimedExtension, path, species, label, mismatch, sizeTier}` — `label` is "Executed on Linux", "Ran under Wine", "Emulated" or "Inspected" | After type detection |
| `evidence` | One normalised evidence item ([`EVIDENCE.md`](EVIDENCE.md)) | As collected, in order |
| `signal` | `{id, evidenceIds}` | When the rule engine first raises a Twilight signal |
| `finding` | `{id, depth, family, creature, evidenceIds}` | When the rule engine first raises a finding; the UI plays the bite or eat when it arrives |
| `analysis-attempt` | `{n, code, exitCode, stderr}` | Each analysis-loop attempt (SPEC §8) |
| `parser-attempt` | `{n, code, exitCode, stderr}` | Each generic-parser attempt (SPEC §6.6) |
| `coverage` | `{steps: [{step, status, detail}]}` | Coverage list update (SPEC §6.6) |
| `verdict` | The report `verdict` object (SPEC §5.4) | Once, from the rule engine |
| `explanation` | `{text, modelAvailable}` | Once |
| `receipt` | The receipt (SPEC §7.5) | After teardown |
| `report` | The full report (SPEC §5.4) | Last event of a `done` job |
| `error` | `{message}` — never a path, stack trace or container output | On `failed` |

Rules:

- Events are stored per job in memory for the job's lifetime and replayed from `Last-Event-ID`.
- `detail` strings and model text are untrusted; clients render them as text, never HTML.
- No event contains the file name or a hash.
