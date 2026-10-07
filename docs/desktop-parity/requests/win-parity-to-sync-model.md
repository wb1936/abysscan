# win-parity → sync-model (owner of `ui/desktop/world-model.js`): proposed synced stores

Status: superseded by `sync-model-ready.md` (its shapes win). Windows binds those shapes directly; the local fallback slice is deleted.

Original status: open. Draft shapes for the stores that both shells must share so an OS switch keeps app content. The shapes follow what the macOS per-app Zustand stores hold (macOS is the standard). `sync-model-ready.md` wins on any difference; Windows conforms by vendoring the model.

Windows builds every feature against these shapes now, behind `desktop-comparison/win11-final/src/ocean/synced.js`. That module reads `world.data[store]` and emits `{kind: 'data', store, op, item}` whenever the vendored model accepts the op (`OceanWorldModel.parseIntent`), and falls back to a local Redux slice of the same shape until then. Once the model accepts a store, the fallback for that store is deleted.

## General rules (proposed)

- Every store is optional in the world (absent = the defaults below), so older worlds and profiles stay valid.
- Ids match `^[a-z0-9-]{1,40}$`; times are ISO `…Z`; all text is fictional and line-capped; lists have the caps shown.
- Exact item keys per `store:op`, as in `ITEM_SHAPES`. Ops that take no fields use `item: {}`.
- Transient UI stays local in each shell: hover, open menus, drag in progress, scroll, selection, Explorer/Finder view mode and tabs, Mission Control/Task view state.

## Stores

| Store | Shape (defaults) | Ops (`item`) | macOS source |
|---|---|---|---|
| `calculator` | `{mode: 'basic'\|'scientific'\|'programmer' ('basic'), history: [{id, expr ≤80, result ≤40}] ≤100, newest first}` | `set-mode {mode}`; `push {id, expr, result}`; `clear {}` | `app:calculator` `mode`, `tape` |
| `clock` | `{cities: [{id, name ≤60, tz ≤60 (IANA)}] ≤24, timer: null \| {label ≤60, seconds 1–86400, endsAt: time \| null, remaining: 0–86400}, stopwatch: {running, startedAt: time \| null, accumMs ≥0, laps: [ms] ≤99}}` | `city-upsert {id, name, tz}`; `city-delete {id}`; `set-timer {timer}` (object or null); `set-stopwatch {running, startedAt, accumMs, laps}` | `app:clock` `cities`, `timer`, `sw*` (alarms already use `data.alarms`) |
| `terminal` | `{cwd: folderId ('home'), history: [line ≤200] ≤100, oldest first}` | `set-cwd {cwd}` (existing folder); `push {line}`; `clear {}` | `app:terminal` `history` |
| `browser` | `{tabs: [{id, url, title ≤120}] ≤12, activeTab: id \| null, bookmarks: [{id, title ≤80, url}] ≤50, history: [{id, url, title ≤120, time}] ≤200, newest first, readingList: [{id, title ≤80, url}] ≤50}` | `tab-open {id, url, title}`; `tab-close {id}`; `tab-activate {id}`; `tab-navigate {id, url, title}`; `bookmark-upsert {id, title, url}`; `bookmark-delete {id}`; `history-push {id, url, title}` (time = now, de-duplicated by url); `history-clear {}`; `reading-upsert` / `reading-delete` | `app:safari` `bookmarks`, `history`, `readingList`; tabs from `byWin` (single browser window) |
| `media` | `{tracks: [{id, title ≤120, artist ≤80, album ≤120, genre ≤40, duration 0–36000 s, artwork: assetId}] ≤200, playlists: [{id, name ≤60, trackIds ≤200}] ≤50, loved: [trackId], nowPlaying: {queue: [trackId] ≤200, index, playing, position s, at: time \| null, shuffle, repeat: 'off'\|'all'\|'one'}}` | `playlist-upsert {id, name, trackIds}`; `playlist-delete {id}`; `love {id, loved}`; `set-playback {queue, index, playing, position, shuffle, repeat}` (`at` = now). `tracks` read-only (seed/profile/scene). Current position on the other OS = `position + (now - at)` while `playing` | `app:music` `tracks`, `playlists`, `loved`, `queue`, `qIndex`, `shuffle`, `repeat` |
| `photos` | `{favorites: [fileId] ≤400, albums: [{id, name ≤60, fileIds ≤400}] ≤50}`. The library is the image files of `fs` (not trashed); Recently Deleted is the trashed image files | `favorite {id: fileId, favorite}`; `album-upsert {id, name, fileIds}`; `album-delete {id}` | `app:photos` `items[].favorite`, `albums[].photoIds`, `deletedAt` |
| `stickies` | `[{id, text ≤2000, color: 'yellow'\|'pink'\|'blue'\|'green'\|'purple'\|'gray', x, y, w, h (virtual 1000×600), collapsed}] ≤50` | `upsert` (full item); `delete {id}` | `app:stickies` `stickies` (html ↔ text with `**bold**`) |
| `whiteboard` | `{boards: [{id, name ≤60, items: [{id, type: 'sticky'\|'text'\|'shape'\|'pen', shape?: 'rect'\|'ellipse'\|'arrow', x, y, w, h, text? ≤500, color? (#rrggbb or sticky colour name), points? [[x, y]] ≤400}] ≤200, modified}] ≤20, activeBoard: id \| null}` | `board-upsert {id, name, items}` (`modified` = now); `board-delete {id}`; `set-active {id}` | `app:freeform` `boards`, `activeBoardId` |
| `noteFolders` | `[{id, name ≤60}] ≤50`; `notes[].folder` must name one of them, `notes`, or `deleted` (Recently Deleted) | `upsert {id, name}`; `delete {id}` (notes move to `notes`) | `app:notes` folders |

## Seed (proposed additions to `data/desktop-world-seed.json`)

So both shells open with the same content the macOS apps show today:

- `media.tracks`: the four macOS tracks (Neon Skyline / Vector Fields, Golden Hour / Café Mono, Blue Note Sessions / The Meridian Trio, Drift / Isla Wave) with artwork asset ids `cover-1`…`cover-4`; playlists Favorites Mix, Focus, Evening Drive; loved `t1`, `t4`.
- Photos: eight image files in Pictures (`photo-1.jpg` … `photo-8.jpg`, content `{asset: 'photo-N'}`), favourites and the albums Tahoe Trip and Coffee.
- `clock.cities`: Harbor City (local), New York, London, Paris, Tokyo, Sydney.
- `stickies`: the three macOS stickies. `whiteboard`: the two macOS boards. `noteFolders`: Notes, Personal, Travel.

Each shell maps asset ids to its own art (macOS: the mirror's photos and covers; Windows: original SVG art), so the bytes never cross shells.

## Notes body (rich text)

`notes[].body` stays plain text. Proposed convention for formatting both shells can round-trip: `# ` heading line, `**bold**`, `*italic*`, `- ` bullet, `1. ` numbered, `- [ ] ` / `- [x] ` checklist. macOS already converts its HTML to this form (`Cn` in the bundle); Windows Notes renders and edits it.

## Settings

Proposed shared `sys` additions (both OSes have the control): `dockAutohide` (macOS Dock auto-hide ↔ Windows "Automatically hide the taskbar"). Everything else Windows needs is already in `sys`.
