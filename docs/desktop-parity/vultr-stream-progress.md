# vultr-stream: backend-driven world

GOAL: the Vultr controller can host the desktop world and change it live: a configurable world source, an SSE event stream that the parent applies, and a build-id health route.

DONE WHEN: `node --test tests/*.test.mjs` and `node tools/e2e/desktops-e2e.mjs` are green, and a live push is proven in both shells with `screens/final-stream-*.png` inspected.

Status: done.

- World source: `DESKTOP_WORLD_DIR` / `DESKTOP_WORLD_URL` (+ `DESKTOP_WORLD_ALLOW_HOSTS`) in `backend/desktop-world-source.mjs`.
- Events: `GET`/`POST /api/desktop/events?run=<id>` in `backend/desktop-world-events.mjs` and `server.mjs`; `DESKTOP_EVENTS_TOKEN` gate. Parent subscription: `subscribeWorldEvents()` in `ui/desktop/desktop.js`.
- Health: `GET /api/health` → `{ok, buildId}` (`backend/desktop-world-build.mjs`).
- Tests: `tests/desktop-world-backend.test.mjs` (9 tests); headless `tests/desktop-world-stream-e2e.mjs` 12/12. Screens `final-stream-01` … `05` inspected: process in Task Manager and Activity Monitor, pushed mail in macOS Mail and Windows Mail, pushed file in File Explorer.
- Reference: `BACKEND.md`; `SCENE-AUTHORING.md` §5 updated.
