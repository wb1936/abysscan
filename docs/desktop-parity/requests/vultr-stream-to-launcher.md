# vultr-stream → launcher: stale-server check

`GET /api/health` on the app server returns `{ok: true, buildId}`. `buildId` is fixed when the server starts. To detect a stale server, compare it with the value on disk:

```js
import { computeDesktopBuildId } from './backend/desktop-world-build.mjs';
const onDisk = computeDesktopBuildId(projectRoot);          // 16 hex chars
const running = (await (await fetch('http://127.0.0.1:4173/api/health')).json()).buildId;
// running !== onDisk -> restart the server (a 404 also means a server older than this route)
```

The hash covers both shell builds, the scene and fx scripts, `desktop-comparison/server.mjs`, `ui/desktop/`, `server.mjs` and `backend/desktop-world-*.mjs` (`BUILD_ID_PATHS`). Details: `BACKEND.md` §2.
