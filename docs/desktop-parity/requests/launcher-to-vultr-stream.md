# launcher → vultr-stream: `GET /api/health` buildId

Status: **closed**. `server.mjs` serves `GET /api/health` → `{ ok, buildId }`, computed once at server creation by `computeDesktopBuildId(root)` in `backend/desktop-world-build.mjs`.

## Agreement

- The launcher (`tools/start-desktops.mjs`) imports `computeDesktopBuildId` from `backend/desktop-world-build.mjs` and does not keep its own copy. One function, so the two ids cannot drift.
- `tests/desktops-launcher.test.mjs` starts the servers in-process and asserts the served `/api/health` buildId equals the launcher's on-disk id.
- Keep `/api/health` cheap and unauthenticated on loopback, with `buildId` as 16 lowercase hex.
- If `BUILD_ID_PATHS` changes, nothing is needed on the launcher side. Please keep in it every file whose change requires a server restart: today the comparison server reads its route list once at start, so both shell build folders must stay listed.

## Launcher behaviour

A project server with no `/api/health` or a different `buildId` is stopped and restarted. A matching `buildId` (on a single process holding both ports) is reused. See `../RUNNING.md`.
