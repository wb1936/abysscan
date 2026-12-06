# Implicit state machines of the live site

Reviewed 2026-11-09 against the live VM tree (read-only snapshot) and the live site. The initial state-machine fixes went live at 06:12 UTC (`/root/deploy-log.txt`, backup `/root/backup-pre-states-20261109T061218Z.tgz`); the later stale-interaction patch went live at 13:19 UTC under marker `20261109T130837Z` (evidence below).

| Machine | States | Where | Weakness found | Result |
|---|---|---|---|---|
| Search decision cache | none → matched / no-match / refused / declined → expired | `backend/threats/store.mjs` | A miss was cached 24 h, so one bad moment blocked a query for a day ("recent binance hack") | **Fixed:** a miss lasts 5 min; a match or decline 24 h |
| Threat build job | idle → researching → writing → ready / failed / cancelled | `backend/threats/routes.mjs` (in memory) | A restart drops the job; status then reads `idle` forever | **Mitigated:** the client restarts a forgotten build once. The server still loses jobs on restart |
| Ocean show feed | polling → received → typed → analysing → done / failed | `ui/job/threat-source.mjs` | One failed poll killed the show; a stalled build never ended | **Fixed:** 8 failed polls tolerated, one restart of an idle build, 8-minute deadline, clear failure text |
| Search panel | idle → checking → results / message → selecting → confirm → creating / uncertain → show | `ui/abyss/threat-search.js`, `ui/job/ocean-show.mjs` | A new query only aborted search; a late Select could open an old dialog, two picks could race, closing during Create could still open a show, and old show callbacks could overwrite newer results | **Fixed and deployed 13:19 UTC:** interaction owners invalidate stale work; Create close/cancel semantics distinguish pre-create research from a dispatched build; show startup observes cancellation before mount. [Live evidence](evidence/stale-interactions-live-verification.md) |
| Desktop page | profile-loading → gate → shells → profile-scene / preview-error | `ui/desktop/desktop.js` | `?job=fish-r-<unbuilt>` (guide 404) opened an empty replay desktop behind a consent gate | **Fixed:** "That simulation isn't available" with a link to the search |
| Consent gate | hidden / shown → accepted (session storage) | `ui/desktop/desktop.js` | None found | No change |
| Loader | loading → titled (about 18 s on a cold load in headless Chromium) | `ui/abyss/index.html` | Long on a cold software-rendered load; "Go straight to search" already skips it | Left alone |

## Open items (not changed)

- Server-side build jobs are lost on restart (needs a persisted job record).
- ~~Search placeholder clipped at 390 px~~ — **fixed** 06:31 UTC: phones show "Try: Zeus or WannaCry" (`ui/abyss/threat-search.js` and its manifest entry; backup `/root/backup-pre-placeholder-20261109T063050Z/`).
- Live probes show harmless `net::ERR_ABORTED` on three `.glb` models when the page navigates away.

## QualVerLoop ratings (0 to 10)

| | Image review (screens at 1440 and 390 px) | Video review (recorded session frame sheets) |
|---|---|---|
| Before | 6.5: the missing-simulation link showed an empty consent card | 6.5: same |
| After | 8.2: the clear unavailable card, search results and no-match/declined messages render correctly on phone | 8.0: home → search → gate → unavailable card plays without errors or stalls |

Verification: 7 new unit tests (`tests/threat-state-machines.test.mjs`), 27 existing threat tests, and `tools/e2e/threat-search-e2e.mjs` (3 new checks) pass. The real build of a new threat was not re-run live, to avoid spending search and inference quota.

## Deploys and live verification (2026-11-09)

| UTC | Change | Files | Backup on VM |
|---|---|---|---|
| 06:12 | Miss cache 5 min; show retry / restart-once / 8-min deadline; unavailable card for unbuilt simulations | `backend/threats/store.mjs`, `ui/job/threat-source.mjs`, `ui/desktop/desktop.js`, `ui/desktop/index.html` | `/root/backup-pre-states-20261109T061218Z.tgz` |
| 06:31 | Short search placeholder on phones | `ui/abyss/threat-search.js` + its `ui/abyss/manifest.json` entry | `/root/backup-pre-placeholder-20261109T063050Z/` |
| 13:19 | Stale interaction ownership, synchronous Create dismissal and abort-aware show startup (marker `20261109T130837Z`; no restart) | `ui/abyss/threat-search.js`, `ui/job/ocean-show.mjs`, search manifest entry | `/root/backup-pre-stale-20261109T130837Z.tgz`; [verification record](evidence/stale-interactions-live-verification.md) |

The 06:12 and 06:31 releases took `/root/deploy.lock`, checked file hashes against the snapshot, backed up, restarted, checked `/api/health` and the changed file, and rolled back on failure (the first 06:12 attempt rolled itself back on a wrong check URL; the second succeeded). The 13:19 static-only install also used the lock, hashes, backup and rollback, but deliberately did not restart: the unchanged routes read same-path UI assets from disk per request, and restarting could interrupt in-memory jobs. Its verification record is linked above.

Live checks after the 06:31 release:

- `/api/health` is `ok:true`; `/api/threats/config` is `search:true, create:true`.
- Missing simulation (`/desktop.html?job=fish-r-nonexistent`): the unavailable card with a "Search a threat" link; no consent gate.
- Real new-threat build "Kaseya VSA ransomware attack": NEW badge, confirm, Create, then Next through every show step (clam, dive, trench, kraken, verdict, done) in 90 s with no page errors. The show ended on "Your simulation is ready". Status reports `ready`, the guide returns 200, and the desktop page opens the "Play Kaseya VSA Supply Chain Ransomware Attack" consent gate.
- Placeholder: 390 px shows "Try: Zeus or WannaCry" (not clipped); 1440 px keeps the full text.
- Representative screenshots/video are retained in the repository: [unavailable-simulation card](evidence/qualverloop/earlier-ux/unavailable-card.png), [mocked card flow](evidence/qualverloop/earlier-ux/unavailable-card-e2e.webm), and [polling/recovery E2E](evidence/qualverloop/bounded-polling/e2e-poll-recovery.webm).
- A 06:32 "search failed" matched another session's restart and succeeded on retry. That session's later deploy kept all of these fixes (checked on the VM).

### Added 06:38 UTC: busy reply

The build job had a hidden state: "all 4 research slots taken". `create` mapped it to a generic failure ("The research did not finish") after the visitor had already spent one of their 3 hourly creates. It now answers `503 {status:"busy"}` ("Several simulations are being built right now. Try again in a minute or two.") before the rate limit is charged, and the confirmation dialog shows that message. Test: `create says "busy" when every research slot is taken…` in `tests/threat-search.test.mjs`. Live in `backend/threats/routes.mjs`; backup `/root/backup-pre-busy-20261109T063822Z.mjs`. The change was ported onto the VM's own file after another session had changed it (hash-checked before and after), not copied from this checkout.

### Added 07:18 UTC: Bestiary filters

A UX sweep of every public page at 390 and 1440 px (overflow, landmarks, labels, errors, touch targets) found the Bestiary filter form unstyled: browser-default fields with the input squeezed beside its label. `ui/abyss/site.css` now styles it (labelled full-width fields, the site's edge and gold focus, 44 px targets, one column under 560 px; plus its `manifest.json` entry; backup `/root/backup-pre-css-20261109T071757Z/`). `ui/bestiary/bestiary.js` now says "1 matching card" instead of "1 matching cards" (backup `/root/backup-pre-plural-*.js`). Live check: search, depth filter and Clear still give 57 → 2 → 1 → 57 cards at both widths, no overflow, no errors; `/about` and the desktop gate are unaffected. Tests: bestiary, server-pages, release-integrity and main-menu suites pass (44) in the repo.

The desktop landmark and short Source links identified in the sweep were fixed below. The skip links were checked separately and are off-screen until focused.

### Added 07:3x UTC: desktop landmark

`/desktop.html` had no `<main>` landmark, so screen-reader users could not jump to the content. `#ocean-stage` now has `role="main"` (`ui/desktop/index.html`, static, backup `/root/backup-pre-main-*.html`). The pinned markup test in `tests/desktop-ui.test.mjs` now expects it; the `desktop-ui` and `browser-integration` suites pass (39). Live: one main landmark; the consent gate and the unavailable card still show as before; no page errors.

### Added 07:4x UTC: source link touch targets

The "Source N" citation links on `/ocean-profiles.html` were 23 px tall (10.9 px text). `ui/desktop/ocean-profiles.css` now gives them `min-height: 32px` and centred text (static file, backup `/root/backup-pre-links-*.css`). Live check at 390 and 1440 px: all 79 links are at least 32 px tall, no overflow, no page errors. `ocean-profiles` and `desktop-ui` suites pass (32). The skip links need no change: checked live at 390 px, they sit off-screen (left -9999) until focused and are 31 to 38 px tall once focused.

### Added 07:33 UTC: bounded shutdown

The journal showed two restarts (05:04, 07:18) ending in `State stop-sigterm timed out` and SIGKILL after systemd's 30 s `TimeoutStopSec`: up to 30 s of possible 502s. The journal does not identify which shutdown wait was responsible. One plausible mechanism was confirmed: `server.close()` waits for every open request, and a stuck request or a slow, unread download never completes. Reproduced locally: without the fix `close()` did not finish within 90 s; with it, 3.0 s. `server.close` in `server.mjs` now calls `closeAllConnections()` after a 3 s grace. Regression test: `tests/server-shutdown.test.mjs`. Live: deployed 07:32 (the live `server.mjs` differs from this checkout, so the same edit was applied to the VM file after a hash check; backup `/root/backup-pre-shutdown-20261109T073246Z.mjs`). Validated on the VM by holding a request open with unfinished headers across `systemctl restart`: stopped in 3 s with a clean "Stopped" (no timeout), health back after 4.1 s. Limit: a restart still drops in-flight builds; this change only bounds how long it takes.

### Added: bounded threat-show polling

A final state-machine review found that the 8-minute deadline was checked only after a successful status response. The GET, its JSON body, and the recovery POST had no per-request timeout or show-abort signal; a hung request could therefore outlive the overall deadline and closing the show could leave its fetch running. Also, the first failed status poll threw immediately instead of retrying.

`ui/job/threat-source.mjs` now bounds each request and JSON parse by the smaller of 10 seconds or the remaining 8-minute deadline, passes the show's abort signal, checks cancellation before recovery and events, retries the first transient failure, and keeps 404 terminal. `pause()` cleans up its abort listener and resolves immediately if already aborted. Regression coverage: `tests/threat-state-machines.test.mjs` checks first-poll 503 recovery, fetch/body stalls, terminal 404, closing during the status request or recovery POST, and a stalled recovery POST. The mocked E2E injects a 503 on the first Qakbot status poll and reaches ready with no unhandled page/console errors. Retained recording: [bounded-polling E2E](evidence/qualverloop/bounded-polling/e2e-poll-recovery.webm) (116.4 s, 1440×900); [confirmation](evidence/qualverloop/bounded-polling/confirm.png), [mid-show](evidence/qualverloop/bounded-polling/show.png), [ready state](evidence/qualverloop/bounded-polling/show-ready.png), and [desktop debrief](evidence/qualverloop/bounded-polling/desktop-debrief.png) are also retained. Image/video review: 8.2/10 and 8.0/10; the transient 503 is invisible in the UI, layout remains intact, and the show reaches ready.

**Live deployment:** static-only install at marker `20261109T101556Z`; backup `/root/backup-pre-poll-20261109T101556Z.mjs`. The guarded deployment verified the served module, `/api/health`, and `/api/threats/config` without restarting the service. Subsequent read-only verification with the host's dedicated key reconfirmed the live polling module hash (`56313e3a12baa986cdd517f44e4429918f0fab6e5903c810c158a08b2fbfa341`), `/api/health` returned `ok:true`, and `/api/threats/config` returned `search:true, create:true, uploads:false`.

### Added: stale interaction ownership and synchronous dismissal (deployed to live)

Reviewing the search panel as a multi-stage state machine found a gap in its original protection: aborting a search did not invalidate an in-flight candidate selection, a Create request, the dynamic show imports, or callbacks from a previous show. A second result could therefore open an outdated confirmation; closing while Create was pending could still let a late success open the show; and an old show's close/failure callback could replace the newer query's status.

`ui/abyss/threat-search.js` now increments an interaction owner at the start of every submission (including invalid submissions), aborts and detaches old search/select/show work, and checks ownership before every asynchronous UI transition. A Select response can open a confirmation only if it still owns the current interaction; this covers repeated searches for the same threat and reversed responses from two candidate picks. In the dialog, Cancel before Create sends at most one best-effort research cancellation. Once Create is dispatched the action becomes Close, and the dialog warns that an accepted build may continue; user dismissal synchronously detaches/aborts the Create before the browser's queued `close` event, does not falsely cancel server-side work, and suppresses any late show. Ambiguous Create outcomes offer a safe Retry instead of blindly starting another build. Dynamic imports and old show callbacks are guarded by the same owner. The changing dialog message is a polite `status` live region so pending and uncertain outcomes can be announced.

`ui/job/ocean-show.mjs` accepts an optional `AbortSignal`, cleans up the pending stylesheet wait if aborted, and checks cancellation around stylesheet/art loading before mounting the show or installing global listeners. The existing flow remains unchanged for callers that omit the signal.

Verification: `tests/threat-search-panel.test.mjs` covers stale Select after a new search, same-threat reuse, invalid-query supersession, reversed candidate picks, a pending Create dismissed by Close and resolved in the same browser evaluation, Escape's cancel event in the same evaluation, actual keyboard Escape, a delayed show import, and stale show callbacks. It observes no `ocean-show.mjs` import and no cancellation request after dispatched Create dismissal. `tests/detonation-ocean-show.test.mjs` covers abort during stylesheet startup and the no-mount/no-listener path. The combined relevant suites (including search state, polling, panel, show, and renderer integrity) passed 63/63. A browser smoke of the exact live-baseline `ocean-show.mjs` port passed both startup-abort checks; the normal mocked E2E and an E2E that served the exact port at `/ui/job/ocean-show.mjs` each passed all 19 checks, including the first-poll 503 and the Windows guide, with no page/console errors or outside requests. The E2E fixture was corrected to cap its Zeus reference at the production 12-step limit, and its end condition now checks the actual ready title rather than a generic `.os-final` button that also appears in the live baseline.

QualVerLoop — initial → final (the initial ratings below are retrospective scores of the first saved captures; no initial mobile capture exists):

| Target | First score | Final score | Relevant final dimensions |
|---|---:|---:|---|
| Desktop pending-Create image | 7.7/10 | 8.5/10 | Composition 8.6, legibility 9.0, fit 8.8 |
| Mobile pending-Create image | Not captured | 8.4/10 | Composition 8.2, legibility 8.3, fit/no overflow 8.7 |
| Focused 9 s interaction video | 7.6/10 | 8.1/10 | Continuity 8.3, pacing 7.9, capture quality 8.4 |
| Full exact-port E2E video | Not captured | 8.2/10 | Continuity 8.6, pacing 7.9, legibility 8.5, technical quality 8.6 |

The first desktop capture caught the backdrop at “Lighting the Abyss 78%”; the first focused clip also began with one white pre-paint frame and stayed on the loading state before showing the latest query. Those lower first scores reflect incomplete capture timing, not an observed page error. Final screenshots show the dialog's warning and Close action clearly; the mobile dialog fits 390×844 without overflow. The 126 s exact-port video covers mocked search, confirmation, show through ready, and desktop debrief with no page/console errors or outside requests. The same-evaluation Create-dismiss race is behavioral, so Playwright assertions—not visuals—verify it. Browser recordings have no audio track by design; remaining weakness is wait-heavy pacing in the E2E recording, while status text stays clear. The highest-impact product improvements were synchronous dismissal ownership and a polite live status region, not a visual restyle. All reviewed initial/final captures are retained in the [QualVerLoop evidence index](evidence/qualverloop/README.md), including the original and final screenshots/videos and frames from the exact-port flow.

**Live deployment complete:** static-only rollout marker `20261109T130837Z`, recorded at `2026-11-09T13:19:33Z`; backup `/root/backup-pre-stale-20261109T130837Z.tgz` contains the original search module, show module and manifest. Live SHA-256: `ui/abyss/threat-search.js` `ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a`; `ui/job/ocean-show.mjs` `16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a`; `ui/abyss/manifest.json` `d5943cd1286c89916ebf5e4c937b14015b592d8c2816ba09d208f94182e856db`. The manifest entry matches the new search-module hash and 17,451 bytes. Independent post-deploy checks confirmed both loopback and public-origin response hashes exactly match, both return 200 with `Content-Type: text/javascript; charset=utf-8` and `Cache-Control: no-store`, `/api/health` returns `ok:true`; its `acceptingJobs:false` is expected because public file uploads are retired, and is separate from threat-scene creation. `/api/threats/config` remains `search:true, create:true, uploads:false`. The actual `loadAbyssAssets` validator passed all 416 assets as the `detonation` service user after install. Systemd remains active with the same PID (`1204905`) and start time (`2026-11-09 08:02:16 UTC`), confirming no restart; the static routes read the existing paths from disk per request, and no application or systemd path-watcher was found. The unchanged live page and search CSS also match the tested checkout hashes (`index.html` `de0d88c2a8576a5c653e08917dc1f60c24088917c8bb191178fbbf4ec22e277d`; `threat-search.css` `34a56578707bb6821d429a397ec8d830ad29711b6263bc8bef21880423704b8d`). The guarded deployment held `/root/deploy.lock`; no external inference or live threat search was used. Public-origin verification last succeeded at 13:53 UTC; later workstation SSH and HTTPS checks timed out, so reachability after that point is unverified (see the evidence record).
