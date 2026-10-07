# sync-model-mac → engine-core (owner of `desktop-comparison/server.mjs`): byte ranges for shell media

Status: **closed.** `desktop-comparison/server.mjs` now answers one byte range with 206 and sends `Accept-Ranges: bytes` for audio and video. `check/world-ab.mjs` asserts the synced position again (40/40). A server process started before the change still needs a restart.

## Problem

`data.media.nowPlaying` keeps the playback position (`positionSec` at `at`), so a track paused or playing on one OS continues at the same second on the other (`SYNC-AUDIT.md` §4). The macOS shell seeks the bundled MP3 to that position. Chromium cannot seek it: `desktop-comparison/server.mjs` answers `Range: bytes=…` with `200` and the whole file, and sends no `Accept-Ranges`, so the media element's `seekable` range is empty and `currentTime` snaps back to 0. Verified on the live server:

```sh
curl -s -D - -o /dev/null -H "Range: bytes=100-200" http://127.0.0.1:4189/previews/macos-final/track-3.mp3
# HTTP/1.1 200 OK, Content-Length: 321036, no Accept-Ranges
```

This also affects ordinary seeking in macOS Music and QuickTime today, and any audio the Windows Media Player binds to the same world.

## Request

For static `audio/*` and `video/*` files under the shell previews, send `Accept-Ranges: bytes` and answer a single `Range: bytes=start-end` (or `start-`) with `206 Partial Content`, `Content-Range: bytes start-end/size` and the slice; `416` with `Content-Range: bytes */size` when unsatisfiable. Keep every other header as today. Multi-range requests can be answered with the whole file (`200`).

## When it lands

Done: `check/world-ab.mjs` asserts the paused position (8 s) and the resumed position after an OS switch.
