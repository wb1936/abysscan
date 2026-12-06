# Threat search: what is deployed

**Live on demo.abysscan.com since 2026-11-09 00:50 UTC** (hotfix 00:59), replacing the Zeus-only preview. Checked live: WannaCry
shows In the ocean, a "write ransomware" query is declined, and Qakbot was researched (4 sources), written (3 attempts) and played
on the Windows desktop with the illustration label. The VM log is `/root/deploy-log.txt`; backups are
`/root/backup-pre-threat-search-<TS>.tgz` and `/root/env-pre-threat-search-<TS>`; new files are listed in
`/root/new-files-threat-search-<TS>.txt`.

## How it was deployed (and how to do the next one)

The VM does not run this checkout: it runs an older release plus selective file deploys from other sessions. So the change was
**ported onto the VM's own files**, never copied over them:

1. Pull the VM tree into a scratch git repo (`C:\Temp\vps-stage\vm`, HEAD = the VM as of 00:31 UTC). `git diff` there is the port.
2. New files copied as they are: `backend/threats/*.mjs`, `data/threat-aliases.json`, `ui/job/threat-source.mjs`,
   `backend/detonation/{quest-writer,upload-scenes}.mjs` and `docs/desktop-parity/QUESTS.md` (the scene writer's prompt and checks).
3. Edits ported by hand: `server.mjs` (threat routes, one shared inference client), `backend/detonation/fish-replays.mjs`
   (`fish-r-<slug>` runs), `backend/detonation/inference.mjs` (`threat` kind, reasoning off for it), `ui/job/ocean-show.mjs` (the
   `story` option), `ui/abyss/threat-search.{js,css}`; only those two entries of `ui/abyss/manifest.json` re-hashed.
4. Test the scratch tree (threat tests, `tools/e2e/threat-search-e2e.mjs`, and the VM's own tests against its untouched HEAD).
5. Deploy with `threat-deploy.sh`: takes `/root/deploy.lock`, refuses if any target file changed since the snapshot, backs up,
   extracts, import-checks `server.mjs` as the service user, restarts, checks `/api/health` and `/api/threats/config`, and rolls
   back on any failure.

### Static UI follow-up (2026-11-09 13:19 UTC)

Deployed stale-interaction ownership and show-start cancellation at marker `20261109T130837Z`; backup:
`/root/backup-pre-stale-20261109T130837Z.tgz`. This was a static-only install of the existing `ui/abyss/threat-search.js`
and `ui/job/ocean-show.mjs` paths, plus an atomic update to the search entry in `ui/abyss/manifest.json`. The optional-signal
show module was installed before its updated caller to keep the mixed-version window backward-compatible. No service restart
was needed: the live process reads existing renderer and `ui/job` paths from disk per request, and the paths/MIME types did not
change. A restart would risk dropping in-memory jobs without activating these same-path byte updates. Before/after validation
used the live `loadAbyssAssets` loader as the `detonation` user, exact loopback and public-origin GET response hashes, `Content-Type`, `Cache-Control`,
health (`acceptingJobs:false` is expected while public uploads are retired) and threat config (`search:true`, `create:true`, `uploads:false`); the process PID/start time stayed unchanged. Treat this as a narrowly scoped exception for verified
static paths—not as a reason to skip restart or integrity checks for server code, new routes, new paths/MIME types, or a changed
file-serving implementation. The last successful public-origin check was at 13:53 UTC; later SSH and HTTPS rechecks timed out from this workstation, so reachability after that point is unconfirmed. The captured record and reproducible public checks are in [`evidence/stale-interactions-live-verification.md`](evidence/stale-interactions-live-verification.md) and [`evidence/deployment/verify-live-public.mjs`](evidence/deployment/verify-live-public.mjs).

The VM's inference client keeps its daily cap in memory (no ledger file) and always asks for 4,096 completion tokens; a researched
scene needs about 2,300 with reasoning off.

## Environment (`/etc/detonation-ocean/env`, root 0600)

- `PARALLEL_API_KEY` is set (copied over SSH stdin, never on a command line or in a log). `DAILY_PARALLEL_CALL_CAP=100`.
- Inference was already on (`DAILY_INFERENCE_CALL_CAP=300`). `VULTR_INFERENCE_THREAT_REASONING_EFFORT` is unset, so threat calls
  send `reasoning_effort: none`: at `minimal`, DeepSeek V4.1 Flash spent the whole budget reasoning and returned an empty scene.
- `THREAT_DIR` is unset: the cache is `/var/lib/detonation-ocean/threats`.

## Spend

The site is public, so anyone can search. Bounds: 10 searches and 3 creates per address per hour; 100 Parallel calls a day;
Decisions answers cached 24 hours per query; a researched scene is built once per threat and cached. One new threat costs 1
Decisions call, 1 to 2 Search calls and 3 to 5 inference calls.

## Check after a deploy

1. `curl -s https://demo.abysscan.com/api/threats/config` → `{"search":true,"create":true,...}`.
2. On the VM: `node --input-type=module - <name> < C:\Temp\vps-stage\live-smoke.mjs` (Host and Origin as Caddy forwards them; a
   documentation address as the client).
3. Play `/desktop.html?job=fish-r-<slug>&os=windows` and read the debrief's sources.

Locally: `npm run e2e:threats` (mocked) and `node --test tests/threat-search*.test.mjs`.
