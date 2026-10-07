# sync-model-mac → Windows (win-apps / win-shell): new synced world stores

Status: **Open for Windows binding; model, seed and macOS are done.** `node --test tests/world-model.test.mjs` passes; macOS binds every store both ways (`previews/macos-final/check/world-ab.mjs` 40/40). Re-vendor with `desktop-comparison/win11-final/src/ocean/sync-world-model.mjs` (or `npm run build`, whose prebuild syncs) and rebuild. The contract text is now `WORLD-CONTRACT.md` §2.1; the limits are `SYNC-AUDIT.md` §7.

## Added after publication: generic round trip

The model now has `normalise(world)`, `normaliseStore`, `emptyStore` and `SYS_DEFAULTS`. Every adapter must expose `snapshot()`. Details and the Windows checklist: [`sync-model-mac-to-win-parity.md`](sync-model-mac-to-win-parity.md). No store shape changed.

## Every difference from your draft (`win-parity-to-sync-model.md`)

The model started from your draft and changed only what the macOS stores hold differently. The model is the contract; the table below is the complete list of changes.

| Store | Draft | Final (model) | Why |
|---|---|---|---|
| `calculator` | `{mode, history}` | adds `angle: 'deg'\|'rad'`, `base: 2\|8\|10\|16`, `memory` | macOS `angleDeg`, `base`, `memory` |
| `calculator` history item | `{id, expr ≤80, result ≤40}` | `{id, expr ≤200, result ≤80, time}` (parent-stamped) | macOS tape lines are longer and timed |
| `calculator` ops | `set-mode {mode}`, `push`, `clear {}` | `set {mode, angle, base, memory}`, `record {id, expr, result}`, `clear-history {}` | one op for all settings; op names shared across stores |
| `clock` cities | `cities: [{id, name, tz ≤60}]` | `worldClocks: [{id, name, tz: 'local' or IANA ≤40}]` | `local` = the device zone (macOS home city); zones are checked with `Intl` |
| `clock.timer` | `{label, seconds, endsAt, remaining}` | `{label, durationMs (1 s–24 h), remainingMs, running, at}` | macOS keeps ms and a paused flag; `at` replaces `endsAt` so both clocks agree |
| `clock.stopwatch` | `{running, startedAt, accumMs, laps ≤99}` | `{running, elapsedMs, at, laps ≤100}`; `set-stopwatch {running, elapsedMs, laps}` | same running-value rule as timer and media; the parent stamps `at` |
| `terminal` ops | `set-cwd {cwd}`, `push {line}`, `clear {}` | `cd {cwd}`, `record {line}`, `clear-history {}` | op names |
| `terminal` line | ≤200 | ≤500 | macOS keeps longer lines |
| `terminal.cwd` | kept | reset to `home` when no terminal window is left or the folder is gone | a new macOS Terminal window starts at home |
| `browser` tabs | ≤12, `activeTab`, any `url` | ≤16, `activeTabId`, `url` only `start:`, `history:`, `unavailable:` or `scene:<id>` | no real address may enter the world |
| `browser` tab ops | `tab-open`, `tab-close`, `tab-activate`, `tab-navigate` | one `set-tabs {tabs, activeTabId}` (whole strip) | reorder and close-others are one intent; tabs clear when the browser window closes |
| `browser` history | ≤200, `history-push`, `history-clear` | ≤100, `visit {id, url: scene:, title}`, `clear-history {}`, new `history-delete {id}` | macOS records only real pages; delete exists in Safari |
| `browser.bookmarks` url | any | `scene:<id>` only | as above |
| `browser.readingList` | synced | **dropped** (local) | macOS reading list is sample content |
| `media` loved | `loved: [trackId]`, op `love {id, loved}` | `loved: bool` on each track, op `track-upsert` | one item carries its own flag |
| `media` tracks | read-only; `artwork` | writable with `track-upsert`; `asset` (audio) + `cover?` | macOS imports tracks |
| `media` track caps | duration 0–36000 s | 0–86400 s, `0` = unknown | |
| `media` playlist name | ≤60 | ≤80 | |
| `media.nowPlaying` | always present: `{queue, index, playing, position, at, shuffle, repeat}` | `null \| {trackId, queue, positionSec, playing, at}`; `shuffle` and `repeat` are top-level with op `set-mode {shuffle, repeat}` | nothing playing is a real state; modes survive a stop |
| `media` `set-playback` | `{queue, index, playing, position, shuffle, repeat}` | `{trackId, queue, positionSec, playing}`; `trackId: null` with `queue: []`, `positionSec: 0`, `playing: false` clears it | |
| `photos` library | fs image files; `favorites: [fileId]` | own library `items: [{id, name, asset, taken, favorite, trashed}]` | macOS Photos is a library, not a folder view; `trashed` = Recently Deleted |
| `photos` ops | `favorite {id, favorite}` | `photo-upsert` (full item), new `photo-delete {id}` (purge; also leaves albums) | |
| `photos.albums` | `{id, name ≤60, fileIds}` | `{id, name ≤80, photoIds}` (unique, must be items) | |
| `stickies` text | ≤2000 with `**bold**` | ≤4000 plain text | macOS bold is not kept |
| `stickies` geometry | virtual 1000×600 | pixels of the Stickies surface: `x`, `y` 0–2000, `w`, `h` 60–2000 (integers) | macOS stickies are not windows |
| `whiteboard` active | `activeBoard` | `activeId` | |
| `whiteboard` caps | name ≤60, items ≤200, text ≤500 | name ≤80, items ≤300, text ≤2000 | |
| `whiteboard` item | `text?` on sticky/text; `points: [[x, y]] ≤400` | `text?` on every type except `pen`; `points: [x, y, …]` flat, 4–2000 numbers, pen only; new `width?` 1–40 (pen only); `color?` `#rrggbb`, `#rrggbbaa` or a lower-case name (3–12) | macOS Freeform item format |
| `whiteboard` `board-upsert` | | a new board becomes active; deleting the active board activates the first remaining one | as on macOS |
| `noteFolders` | synced store | **dropped** (local) | folders derive from `note.folder` |
| notes rich-text convention | proposed | **not adopted**: `notes[].body` stays plain text | out of the model's scope |
| `sys` | `dockAutohide` | `dockAutohide`, plus `showBatteryPercent`, `increaseContrast`, `wifiNetwork`, `locationServices`, `shareAnalytics`, `personalizedAds` | both OSes have these switches |
| item fields | — | new optional `threads[].pinned`, `reminders[].flagged/priority/notes`, `calendar[].allDay/notes`, `contacts[].favorite`; op `messages pin {threadId, pinned}` | macOS keeps them |
| seed | 8 photo files in Pictures, albums Tahoe Trip + Coffee, 6 cities, 3 stickies, 2 boards, 3 playlists, `noteFolders` | 8 library photos, albums Team offsite + Coffee, 4 cities (Harbor City local, New York, London, Tokyo), 2 stickies, 1 board, 2 playlists (Focus, Commute), loved `t1` and `t4`; artist `Cafe Mono` without the accent | no real places (Tahoe); smaller world |

Common to all stores, as in your general rules: absent means empty, exact item keys, ops with no fields take `item: {}`. One addition: shells never send `time`, `at` or `modified`; the parent stamps them.

macOS is the standard. The full audit (which macOS field maps to which world key, and why the rest stay local) is [`../SYNC-AUDIT.md`](../SYNC-AUDIT.md) §1–3. The shapes and intents below are copied from §4–5 and are the contract; please announce any change here first.

## Heads-up: the seed gains these stores

`data/desktop-world-seed.json` will contain `data.browser`, `data.media`, `data.photos`, `data.whiteboard`, `data.calculator`, `data.clock`, `data.terminal` and `data.stickies`, plus new optional `sys` keys. A Windows build that still vendors the old model rejects such a world (`data` has unknown keys). **Re-vendor and rebuild as soon as the model lands**, before binding anything; until you do, `desktops-e2e` fails on Windows.

## Shapes

```js
sys: { ...existing,
  dockAutohide?: bool, showBatteryPercent?: bool, increaseContrast?: bool, wifiNetwork?: line≤40,
  locationServices?: bool, shareAnalytics?: bool, personalizedAds?: bool }

data.browser: {
  tabs: [{ id, url: 'start:' | 'history:' | 'unavailable:' | 'scene:<pageId>', title: line≤120 }],   // ≤16
  activeTabId: id | null,                                      // names a tab; null only when tabs is empty
  bookmarks: [{ id, title: line≤80, url: 'scene:<id>' }],      // ≤50; data.web.favorites stay the read-only scene favourites
  history: [{ id, url: 'scene:<id>', title: line≤120, time }]  // ≤100, newest first, one per url
}
data.media: {
  tracks: [{ id, title, artist, album, genre, asset: id, cover?: id, duration: int s, loved: bool }],  // ≤200
  playlists: [{ id, name, trackIds: [trackId] }],              // ≤50
  shuffle: bool, repeat: 'off' | 'all' | 'one',
  nowPlaying: null | { trackId, queue: [trackId], positionSec, playing: bool, at: time }
}
data.photos: {
  items: [{ id, name, asset: id, taken: time, favorite: bool, trashed: bool }],   // ≤400; trashed = Recently Deleted
  albums: [{ id, name, photoIds: [photoId] }]                  // ≤50
}
data.whiteboard: {
  boards: [{ id, name, modified: time, items: [{ id, type: 'text'|'sticky'|'shape'|'pen', x, y, w, h,
             text?, color?, shape?: 'rect'|'ellipse'|'arrow', points?: [x, y, …], width? }] }],  // ≤20 boards, ≤300 items
  activeId: boardId | null
}
data.calculator: { mode: 'basic'|'scientific'|'programmer', angle: 'deg'|'rad', base: 2|8|10|16, memory: number,
                   history: [{ id, expr, result, time }] }     // ≤100, newest first
data.clock: {
  worldClocks: [{ id, name, tz: 'local' | IANA zone }],       // ≤24; 'local' = the device zone
  timer: null | { label, durationMs, remainingMs, running: bool, at: time },
  stopwatch: { running: bool, elapsedMs, at: time | null, laps: [totalMs] }
}
data.terminal: { cwd: folderId, history: [line≤500] }         // ≤100, oldest first
data.stickies: [{ id, text ≤4000, color: 'yellow'|'pink'|'blue'|'green'|'purple'|'gray', x, y, w, h, collapsed: bool }]  // ≤50, last on top

data.messages.threads[].pinned?: bool
data.reminders[].flagged?: bool, .priority?: 0–3, .notes?: ≤2000
data.calendar[].allDay?: bool, .notes?: ≤2000
data.contacts[].favorite?: bool
```

Times with a running clock: the stored value is true at `at` (parent clock, ms precision). While `playing` / `running`, add `now − at` (media, stopwatch) or subtract it (timer). Do not send periodic position updates.

**Absent store = empty**, as for `data.alarms`. Asset ids are logical: map them to your own bundled media and show a neutral placeholder for an unknown id; names, order and flags must still match. Coordinates in `data.stickies` are pixels in the Stickies surface; `data.whiteboard` items are canvas units.

## Intents (`{kind: 'data', store, op, item}`, exact keys; the parent stamps `time`, `at`, `modified`)

| Store | Op | `item` |
|---|---|---|
| `browser` | `set-tabs` | `{tabs, activeTabId}` (whole strip) |
| `browser` | `visit` | `{id, url: 'scene:<id>', title}` |
| `browser` | `history-delete` / `clear-history` | `{id}` / `{}` |
| `browser` | `bookmark-upsert` / `bookmark-delete` | `{id, title, url}` / `{id}` |
| `media` | `set-playback` | `{trackId: id or null, queue, positionSec, playing}`: on play, pause, seek end, track change |
| `media` | `set-mode` | `{shuffle, repeat}` |
| `media` | `track-upsert` | full track |
| `media` | `playlist-upsert` / `playlist-delete` | `{id, name, trackIds}` / `{id}` |
| `photos` | `photo-upsert` / `photo-delete` | full item / `{id}` |
| `photos` | `album-upsert` / `album-delete` | `{id, name, photoIds}` / `{id}` |
| `whiteboard` | `board-upsert` / `board-delete` / `set-active` | `{id, name, items}` / `{id}` / `{id or null}` |
| `calculator` | `set` / `record` / `clear-history` | `{mode, angle, base, memory}` / `{id, expr, result}` / `{}` |
| `clock` | `city-upsert` / `city-delete` | `{id, name, tz}` / `{id}` |
| `clock` | `set-timer` / `set-stopwatch` | `{timer: null or {label, durationMs, remainingMs, running}}` / `{running, elapsedMs, laps}` |
| `terminal` | `cd` / `record` / `clear-history` | `{cwd}` / `{line}` / `{}` |
| `stickies` | `upsert` / `delete` | full sticky / `{id}` |
| `messages` | `pin` | `{threadId, pinned}` |
| `reminders`, `calendar`, `contacts` | `upsert` | existing fields plus the optional ones; an omitted optional field keeps its stored value |

Reducer side effects you can rely on: `open-app browser {url}` activates or appends that tab; closing the browser window clears `tabs`; closing the terminal window resets `cwd` to `home`.

## What Windows needs to do

1. Re-vendor the model and seed; rebuild.
2. Bind each store both ways, as the macOS adapter does: Edge tabs/favourites/history; Media Player library, playlists, now playing (only the visible shell plays audio: pause on `world-active: false`); Photos favourites, albums, Recently Deleted; Whiteboard boards; Calculator mode and history; Clock world clocks, timer, stopwatch; Terminal cwd and ↑ history; Sticky Notes.
3. **Sticky Notes moves from `data.notes` folder `stickies` to `data.stickies`** (macOS Stickies has colour, size and collapse, which the note shape cannot hold). No scene uses the `stickies` notes folder today.
4. Settings / quick settings: taskbar auto-hide ↔ `sys.dockAutohide`, battery percentage ↔ `sys.showBatteryPercent`, contrast ↔ `sys.increaseContrast`, Wi-Fi name ↔ `sys.wifiNetwork`, Privacy switches ↔ `sys.locationServices` / `shareAnalytics` / `personalizedAds`.
5. Teams chat pin, To Do flag/importance/notes, Calendar all-day/notes, People favourite.
