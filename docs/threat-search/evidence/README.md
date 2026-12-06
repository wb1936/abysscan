# Threat-search evidence archive

This directory keeps the deployment and visual-review evidence inside the repository instead of pointing only to workstation temp paths.

- [`stale-interactions-live-verification.md`](stale-interactions-live-verification.md): deployment marker, backup contents, actual public/loopback response hashes and headers, manifest-loader result, service state, and test receipts.
- [`deployment/verify-live-public.mjs`](deployment/verify-live-public.mjs) plus [`live-public-check.json`](live-public-check.json): a no-auth, read-only checker and the successful public receipt at 13:53 UTC. [`live-public-browser-check.json`](live-public-browser-check.json) records a later Chromium reachability timeout; the current reachability limitation is also explained in the deployment record.
- [`deployment/`](deployment/): exact guarded deployment script and live-baseline `ocean-show.mjs` port. Both the original one-off E2E harness and a repo-relative replay harness are retained; the replay's sanitized 19/19 transcript and video are in `qualverloop/stale-interactions/`. To rerun, use the command in the replay script header and set `PLAYWRIGHT_CORE`/`CHROME_PATH` if the local browser paths differ; all application APIs are mocked.
- [`qualverloop/`](qualverloop/): first and final screenshots/videos, representative flow frames, and rating rationale.
- `SHA256SUMS.txt`: hashes for every other retained evidence file (the manifest excludes itself and is regenerated after evidence changes).

The browser recordings are mocked; no live search or inference request was used. The public GET checks in the deployment record are actual read-only requests to the live site. No commit or push was made.