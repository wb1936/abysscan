# Abyss upload on the live site: recording and video review

**Result: the reviewed clip scored 8.3/10 (loop 2, 93.4 s).** The file [`abyss-upload-live.mp4`](abyss-upload-live.mp4) has since been replaced by a re-recording made after the report update below (job `j-9194063f328d9468`, 97.4 s). Both are 1280×800 H.264 (yuv420p, 25 fps, faststart) with no audio, and both are the recorder's output with no manual edit. The re-recording was checked on its final frame only and was not re-rated.

- **Recorded:** `tools/record-upload.mjs samples/beacon.py`, with `RECORD_BASE_URL=https://demo.abysscan.com/` and `RECORD_AUTH` taken from the judge login.
- **Flow:** loader, main menu, Drop a file, the ocean show (catch, your fish, running, analysing, the dive, verdict, done), "Sandbox destroyed" with **Open the full report**, then the report.
- **Verdict:** Abyss · Takes control (`persistence`, `remote-control`). The tripod fish ate the file.
- **Jobs:** `j-b8632a6bf98d2814` (loop 0), `j-00e7acf791c089bc` (loop 1), `j-c61efcc103e78b46` (loop 2). Every run ended with "Done. The sandbox is gone." and no page errors.

## Ratings

| Criterion | Loop 0 | Loop 1 | Loop 2 |
|---|---|---|---|
| Opening | 4.0: 5 s of white tab | 8.5: hand-trimmed | 8.5: the recorder cuts the blank tab |
| Flow completeness | 9.0 | 9.0 | 9.0 |
| Accuracy and consistency | 6.0 | 8.5 | 8.5 |
| Legibility | 6.5 | 7.5 | 8.0 |
| Pacing | 6.5: the job page replays the dive | 8.0 | 8.0 |
| Media properties | 7.5 | 8.0 | 8.0 |
| **Overall** | **6.6** | **8.2** | **8.3** |

## What the video showed, and the fix

1. **The Abyss result sat beside the Trench label.** The gauge dot follows the camera height, the labels sat at zone centres, and the Abyss camera stop is below the Abyss band. Fix: `tools/patch-abyss-sprites.mjs` hook 17 moves each label to its zone's camera stop.
2. **The HUD gave the wrong metres for the Trench.** The bundle mapped camera height to the old 0–6,000 m ladder, so the Trench stop read 4,976 m. Fix: hook 18 maps it to the five tier ranges. The Abyss stop now reads about 5,000 m, as the job view does, and the deepest stop stays under 10,000 m for the 4-digit odometer.
3. **The Twilight and Midnight labels overlapped.** Fix: the gauge is now 60vh tall, and the sub-lines use `--dim` so they read over sunlit water.
4. **The job page replayed the dive.** It started again from "Waiting" just after the show said "Sandbox destroyed". Fix: "Open the full report" links with `?seen`, so the job view starts skipped. The flag is removed from the address bar, so a copied link still plays the dive.
5. **The clam covered the job view's zone labels.** On a 384 px column the fish tag, clam and gauge cannot sit side by side. Fix: the labels are dark chips, and the depth readout moved to the top left so it no longer reads as a Trench label.
6. **`diff.csv` headers broke mid-word**, for example "size_bef / ore". Fix: headers do not wrap, cells keep a 7ch minimum width, and a wide table scrolls inside its card.
7. **The site was slow to first paint.** Caddy served everything uncompressed, including the 1.4 MB bundle. Fix: `encode @compressible zstd gzip` for every path except `/api/*`, so the SSE job stream is not buffered. First paint went from 2.3 s to 1.3 s and DOMContentLoaded from 3.5 s to 1.6 s. Server-side events still stream: loop 2's job page received them live.
8. **The recorder kept the blank white tab** before the site's first paint. Fix: it finds the leading white frames with ffmpeg (`negate,blackdetect`) and cuts them. The page clock cannot be used for this, because the video clock runs about 2 s behind it.

## Report update (2026-10-26, after the review)

The clip was re-recorded after this update (job `j-9194063f328d9468`, 97.4 s); the file above is that recording.

- **Read order:** verdict, then the model's explanation, then **What to do now**, then the proof (findings, signals, receipt, coverage, analysis output, evidence).
- **What to do now:** one plain-language step per finding kind (the `ACTIONS` table in `ui/job/creatures.mjs`; a test requires one for every finding). Under the steps are the indicators from the evidence (`ui/job/indicators.mjs`): hosts to block, files written, changed or deleted, files read, and programs run.
- **Download indicators (JSON):** job, depth, findings, signals, the same indicator lists, and a note that the sandbox blocked every connection. The service keeps no copy or hash of the file, so none is included.
- **Explanation:** the prompt now asks for two to four everyday sentences, with no Markdown and no internal terms. The report shows `**bold**` as bold and drops other Markdown markers. The evidence still never reaches this prompt.

## Remaining weaknesses

- Captions are small at 1280×800.
- During navigation, the job page shows an empty skeleton for about 1 s.
- "What the analysis code produced" is model output, shown as produced. In loop 2 it was a `decoded.txt` full of undecodable bytes.

## Checks

- **Patch hooks:** `node tools/patch-abyss-sprites.mjs` reproduced the live bundle byte for byte before the new hooks were added.
- **Gauge alignment:** with the camera settled, each stop's dot equals its label's position (local: Abyss dot 0.5227, label 0.521).
- **Targeted tests:** `node --test tests/detonation-main-menu.test.mjs tests/detonation-job-view.test.mjs tests/browser-integration.test.mjs` passes 51/51. `ui/abyss/manifest.json` was refreshed with `tools/refresh-abyss-manifest.mjs`; the server refuses mismatched renderer assets.
- **Full suite:** `node --test tests/*.test.mjs` passes 978 of 987. Four tests fail, all outside the changed files: the job-cap abort, the lit-ocean asset hashes (two tests), and the wording of the launcher `.bat`.
- **Live deploy:** the deployed files' md5 sums match local, `/api/health` reports `acceptingJobs:true`, and `caddy validate` passed before the reload.

Backups and rollback steps are recorded in [`../USER-DECISIONS.md`](../USER-DECISIONS.md), under "Front-end update (2026-10-26)".
