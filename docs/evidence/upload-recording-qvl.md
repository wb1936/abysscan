# Live upload recording: qualverloop -Video

The goal: record one live-site Abyss-level upload end to end, from the site loading to the full report option, then review it with `$qualverloop -Video` and fix what it finds until the review scores 8.0 or higher.

**Result: loop 6 scores 8.4 overall.** Clip: `.tmp-review/rec/loop6.mp4`, live job `j-2f350236f0804472`.

## How the clips are recorded

- Recorder: `node tools/record-upload.mjs samples/beacon.py <out.mp4>`. It uses Playwright with a headless shell at 1280×800 and 25 fps, and cuts the blank tab before the first paint.
- Live target: the production controller on the Vultr VM (`demo.abysscan.com`, served from `/opt/detonation-ocean`). The recorder reaches the controller at `127.0.0.1:4173` through an SSH tunnel: `ssh -N -L 4173:127.0.0.1:4173 root@<vm>`. This is the same backend and the same files Caddy serves publicly; only the basic-auth gate is skipped.
- Sample: `samples/beacon.py` (systemd user unit, autostart entry, crontab, a beacon to 198.51.100.9). The live verdict is **Abyss · Takes control · 4,000–6,000 m**.
- Deployed files are verified by md5 against the VM: see `.tmp-review/rec/deployed2.txt` (loops 1–3) and `deployed3.txt` (loop 6).

## Ratings per loop (overall, 0.0–10.0)

The ratings for loops 0 and 3 were re-rated later from their saved contact sheets (`.tmp-review/rec/l0/`, `l3/`); the ratings made at the time were not kept. Loops 4–6 were rated when they were recorded.

| Loop | Clip | Overall | Main problems found |
|---|---|---|---|
| 0 | `loop0.mp4` (113.9 s) | 6.9 | About 5 s of blank white tab before the loader. The report's `diff.csv` header split mid-word ("size_bef / ore"). Depth-gauge labels were unreadable over sunlit water. The depth readout sat beside the Trench label. |
| 1–3 | `loop1`–`loop3.mp4` | 8.2 at loop 3 | The fixes for those problems shipped (see below). |
| 4 | `loop4.mp4` (100.0 s), job `j-a02577a09e8c76fc` | 7.9 | Re-recorded against the current deploy. "Open the full report" loaded the job page with about 1.5 s of empty skeleton panels, then "Connecting to the job." with every SONAR step **WAITING** and the octopus **Waiting**, for a job that had already finished. |
| 5 | `loop5.mp4` (115.1 s), job `j-984b2c6ff64d2ea1` | 8.2 | The flash is gone. This live run hit an attempt with no runnable script, and the bubble printed raw `attempt 1 exit null ✗`. |
| 6 | `loop6.mp4` (108.0 s), job `j-2f350236f0804472` | **8.4** | None blocking (see the remaining weaknesses below). |

## Loop 6 scores

| Category | Score | Reason |
|---|---|---|
| Flow completeness (site start → report) | 9.2 | Every stage is on screen: loader, surface and upload, catch, fish identity, run with trace chips, octopus analysis, dive to 5,090 m, Tripod-fish verdict, "Sandbox destroyed · Host canary unchanged", **Open the full report**, then the report. |
| Continuity | 8.6 | One ocean from the upload to the verdict. The report hand-off now shows only a short "Opening the report…" line, never a fake live state. |
| Visual polish and lighting | 8.3 | Lit sprites and a coherent depth palette. The verdict fish and the creature are clear against the dark water. |
| Narrative clarity and copy | 8.4 | The panel copy says what happened at each step; the raw "exit null" text is gone. |
| Readability | 8.0 | The HUD, chips and gauge labels read well at 1280×800. The body text in the step panel is small. |
| Pacing | 7.9 | 108 s in total. The catch and clam steps take about 20 s with similar frames. |
| Report presentation | 8.0 | The depth banner, findings with evidence links and a `diff.csv` table with whole column names. Styling is plain next to the ocean. |
| Media properties | 8.5 | H.264, 1280×800, 25 fps, no blank lead-in, no page errors. The recording has no audio track. |
| **Overall** | **8.4** | |

## Fixes shipped in this goal

- **Loops 1–3** (`ui/abyss/retro-pixel.css`, `ui/job/job.css`, `tools/record-upload.mjs`):
  - The recorder cuts the blank tab before the first paint.
  - The depth gauge is taller and its sub-labels use `--dim`, so they read over sunlit water.
  - Zone labels sit on dark chips, and the depth readout moved away from the Trench label.
  - `diff.csv` headers no longer wrap, and a wide table scrolls inside its card.
  - The depth colours are consistent across badges, replay tints and bite flashes.
- **Loop 5** (`job.html`, `ui/job/main.mjs`, `ui/job/job.css`):
  - The job grid starts hidden behind an "Opening the job…" line.
  - A normal live job shows the grid immediately.
  - With `?seen` (the link from the ocean show), the grid appears only when the report is drawn.
  - Regression test: `tests/detonation-job-view.test.mjs` › "?seen (from the ocean show) opens on the report: the empty live run never shows".
- **Loop 6** (`ui/job/ocean-show.mjs`, `ui/job/view.mjs`): an attempt where the model sent no runnable script (`exitCode: null`, see `backend/detonation/analysis-loop.mjs`) now reads "no script" in the bubble and "no script to run" on the job page.

## Verification

- `node --test tests/detonation-job-view.test.mjs tests/detonation-server-pages.test.mjs`: 42/42 pass. `tests/detonation-main-menu.test.mjs`: 11/11 pass.
- `node --test tests/*.test.mjs`: 980 pass, 3 fail, 5 skipped. The 3 failures were already failing before this change (`.tmp-review/rec/fulltest.log`): two morphology-asset tests and the demo-launcher test. They do not involve the job view.
- Live deploy: the md5s of `job.html`, `ui/job/{main,view,ocean-show}.mjs` and `ui/job/job.css` on the VM match the local files. The originals are backed up on the VM in `/root/deploy-bak/seen-fix/`.

## Remaining weaknesses (not blocking)

- Pacing: the catch and clam steps could be shorter.
- The step-panel body text is small at 1280×800.
- The report page is plainer than the ocean views.
- The clip has no audio track. Headless recording captures none, although the site has sound.
