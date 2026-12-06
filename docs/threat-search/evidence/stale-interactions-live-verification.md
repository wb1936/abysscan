# Stale-interaction rollout — verification record

This record and the linked artifacts are retained in the repository so the rollout and visual review are inspectable without access to the original workstation temp directory.

## Deployment

- Site: `https://demo.abysscan.com`
- Application: `/opt/detonation-ocean`
- Marker: `20261109T130837Z`
- Deploy-log timestamp: `2026-11-09T13:19:33Z`
- Backup: `/root/backup-pre-stale-20261109T130837Z.tgz`
- Exact remote installer: [`deployment/deploy-stale-interactions.sh`](deployment/deploy-stale-interactions.sh), SHA-256 `7a598879f391972725e9c7da1f301db5bcda54d4dfebec0211f7678462360628`
- Exact deployed live-baseline show port: [`deployment/ocean-show-abort-port.mjs`](deployment/ocean-show-abort-port.mjs), SHA-256 `16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a`
- Caller: repository [`ui/abyss/threat-search.js`](../../../ui/abyss/threat-search.js), SHA-256 `ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a`

The guarded installer acquired `/root/deploy.lock`, checked the live snapshot and staged hashes, backed up all three targets, installed the optional-signal show module before its caller, updated only the search entry in the renderer manifest, and performed rollback-gated validation. The backup contains exactly:

```text
ui/abyss/manifest.json
ui/abyss/threat-search.js
ui/job/ocean-show.mjs
```

No service restart was performed. The existing renderer and `ui/job` routes read bytes from disk per request for these unchanged paths and MIME types. The live process remained active with `MainPID=1204905` and `ExecMainStartTimestamp=Mon 2026-11-09 08:02:16 UTC`. `systemctl` reported no path-unit triggers; a read-only search of production `backend/` and `ui/` sources found no file-watcher references.

## Post-deploy live evidence

### Files and manifest

```text
ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a  ui/abyss/threat-search.js
16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a  ui/job/ocean-show.mjs
d5943cd1286c89916ebf5e4c937b14015b592d8c2816ba09d208f94182e856db  ui/abyss/manifest.json
manifest entry: ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a 17451
renderer manifest verified: 416 assets
```

The `loadAbyssAssets` check was invoked against the installed tree as the `detonation` service user. The same 416-asset validation passed before installation.

### Public and loopback HTTP

Both endpoints were checked through loopback and through the public HTTPS origin. Public-origin body SHA-256 results:

```text
https://demo.abysscan.com/ui/abyss/threat-search.js?verify=20261109T130837Z
ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a

https://demo.abysscan.com/ui/job/ocean-show.mjs?verify=20261109T130837Z
16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a
```

Both public responses returned `HTTP/1.1 200 OK`, `Content-Type: text/javascript; charset=utf-8`, and `Cache-Control: no-store`. Loopback responses returned the same two hashes and headers.

```json
{"ok":true,"buildId":"d62748ea27b993da","acceptingJobs":false,"queueDepth":0}
{"search":true,"create":true,"uploads":false}
```

`acceptingJobs:false` is expected because public file upload is retired; it does not disable threat-scene creation. The separate threat config confirms search and create remain enabled.

The unchanged live `ui/abyss/index.html` and `ui/abyss/threat-search.css` hashes match the checkout used by the mocked browser E2E:

```text
de0d88c2a8576a5c653e08917dc1f60c24088917c8bb191178fbbf4ec22e277d  ui/abyss/index.html
34a56578707bb6821d429a397ec8d830ad29711b6263bc8bef21880423704b8d  ui/abyss/threat-search.css
```

A repository-local read-only checker, [`deployment/verify-live-public.mjs`](deployment/verify-live-public.mjs), repeated the public asset, health and config checks at `2026-11-09T13:53:02Z`; its machine-readable receipt is [`live-public-check.json`](live-public-check.json). The deployment log recorded the static install and backup path at `2026-11-09T13:19:33Z`. Neither validation pass made a live threat search or inference request.

## Automated verification

- Syntax checks passed for the changed JavaScript and test modules; `bash -n` passed for the installer and runner.
- Relevant serial Node test suites: **63 passed, 0 failed** (`tests/threat-state-machines.test.mjs`, `tests/threat-search.test.mjs`, `tests/threat-search-panel.test.mjs`, `tests/detonation-ocean-show.test.mjs`, `tests/release-integrity.test.mjs`).
- Regular mocked browser E2E: **19 checks passed**.
- Exact-port mocked browser E2E: **19 checks passed**. The original run used [`deployment/e2e-port-smoke-original.mjs`](deployment/e2e-port-smoke-original.mjs); a repo-relative replay using [`deployment/e2e-port-smoke-replay.mjs`](deployment/e2e-port-smoke-replay.mjs) passed **19/19** again. Its sanitized [transcript](qualverloop/stale-interactions/replay-output-sanitized.txt), [video](qualverloop/stale-interactions/replay-run-sanitized/page@577afb71604641f9a07ed9e808d08fc7.webm), [confirmation screenshot](qualverloop/stale-interactions/replay-run-sanitized/4-confirm.png), and [ready screenshot](qualverloop/stale-interactions/replay-run-sanitized/11-show-done.png) are retained. The test intercepted APIs, blocked outside requests, injected an initial status 503, and reached the show-ready/desktop-debrief states without page or console errors.
- Startup-abort regression against the deployed show-port behavior: **2 checks passed**. The same cancellation cases are in the repository's `tests/detonation-ocean-show.test.mjs`.

The one-off E2E harness was run on the original workstation and retains its original local Playwright/browser paths. The assertions, fixture, test modules, and exact port source are included here for inspection; the repository-relative replay harness is also retained.

## Later reachability limitation

The last successful public-origin check is the machine-readable receipt above (`2026-11-09T13:53:02Z`). Later read-only follow-ups from this workstation timed out on SSH to the VM and on public HTTPS from the local Node checker and separate fetch service; a Playwright Chromium navigation to `/api/health` also timed out before receiving an HTTP status (see [`live-public-browser-check.json`](live-public-browser-check.json)). No deployment or application changes followed. The cause is undetermined; the successful receipt proves the deployed bytes, health and threat config at 13:53Z, but reachability after that time could not be re-verified from this environment.

## Visual review artifacts

All referenced captures are copied under [`qualverloop/`](qualverloop/); see its README for the initial/final ratings and dimension notes. The full exact-port browser recording is 126 seconds at 1440×900. Its browser-test recording has no audio track by design. No actual live inference was used in any recorded flow.
