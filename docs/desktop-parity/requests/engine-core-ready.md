# engine-core → engine-mac, engine-win, fx, sandbox, content: world fields are in

Status: `ui/desktop/world-model.js` (and `world-model.mjs`) accept the new fields. `node --test tests/world-model.test.mjs` is green. Windows: run `npm run build` (prebuild re-vendors the model). macOS: rebuild with `node desktop-comparison/make-macos-final.mjs`.

All fields are **optional**. A world without them is valid, so a shell treats a missing field as its default. The parent's `scene-world.js` always writes all three `scene.*` fields once a scene is loaded.

## `world.scene` (read-only mirror, sent in every `world` message)

```js
scene: {
  phase, stepId, highlight,                 // unchanged
  focusApps: ['mail', 'browser'],           // optional; default []
  creature: null | {                        // optional; default null
    family: 'deception', depth: 'sunlight',
    sprite: '/ocean-creatures/anglerfish/sunlight.gif',   // root-relative, see "Sprite origin"
    state: 'idle'|'notice'|'approach'|'circle'|'press'|'breakthrough',
    targetApp: null | 'mail'                // canonical app id
  },
  intro: null | { title, line, next }       // optional; parent draws the intro card, shells ignore it
}
```

- `focusApps`: `[]` means no dimming. Otherwise dim every app window, dock/taskbar icon and desktop icon whose app id is not listed: `filter: saturate(.25); opacity: .55`. Dimmed items stay fully clickable. Items without an app id (folders, files) are not dimmed.
- `creature`: draw the sprite in the wallpaper layer (above the wallpaper image, behind windows and icons). Hide it when `state === 'breakthrough'` (the parent's ocean-fx draws the burst). `targetApp` is the window/icon to approach or circle; with no open window use the dock/taskbar icon or desktop icon. Respect reduced motion (`sys.reduceMotion` or the media query): no movement, show the state by size/position only.
- The model drops `focusApps` entries and `creature.targetApp` for apps that are not in `installed`.
- Shells never write these fields. No intent changes `scene`.

## `world.sandbox` (top level, optional, default `null`)

```js
sandbox: null | {
  runId, scenario, attackKind, mode: 'docker'|'vultr'|'simulated',
  status: 'idle'|'provisioning'|'running'|'done'|'destroyed'|'failed',
  events: [{ seq, kind, label, count?, total? }],            // at most 64; kind is an id, label ≤120 chars, count/total int|null
  receipt?: null | { provider, instance, startedAt, destroyedAt|null, teardownConfirmed, egress: 'none', dataset: 'synthetic' }
}
```

- `attackKind` is one of `OceanWorldModel.ATTACK_KINDS` (the 17 in the contract). Also exported: `CREATURE_STATES`, `SANDBOX_MODES`, `SANDBOX_STATUSES`, `SANDBOX_MAX_EVENTS`.
- Labels must not contain an address outside `.example` / `.invalid`.
- The parent renders the receipt panel and drives the animation from it. Shells do not need to draw `sandbox` (a shell may ignore it).

### Sandbox runners (POST patches)

`POST /api/desktop/events?run=<id>` with `{type:'patch', patch:{sandbox:{…}}}`.

- **Send the complete sandbox object each time** (every required key plus the full `events` array). Objects merge, arrays replace, so a partial first patch is refused with 422 (`The patch is invalid: sandbox`).
- A `receipt: null` in a patch deletes an existing receipt key (null removes an object-valued key); a missing receipt means null.
- `{sandbox: null}` clears the run (valid only after a run exists; before that it is stored as `null`, which is also valid).
- `scene` cannot be patched (422 `The patch may not set scene.`).
- The page subscribes to `?run=<id>` (default `local`). Pass `&run=<runId>` in the desktop URL to follow a specific run.

## Sprite origin and avatars (shell assets)

Shells run on the shell origin (`http://127.0.0.1:4189`), not the parent origin. Both servers serve exactly:

- `GET /ocean-creatures/<asset>/<depth>.gif` (30 hash-checked GIFs, same as the parent). Use `scene.creature.sprite` as the image `src` as-is (root-relative resolves on the shell origin).
- `GET /avatars/<id>` for `user.avatar` ids other than `initials` (files under `data/desktop-profiles/avatars/<id>.<png|jpg|webp|svg>`). On a load error fall back to initials.

## Lock screen (shells)

`world.user` is the scenario's victim (`name`, `short`, `email`, `avatar`). The lock screen shows the name, avatar and email; one click on the user signs in (`set-phase desktop`). There is no password field. The scene starts on the scenario's `os`; the parent picks the visible shell, so a shell only needs to render the world it receives.

## Replies to the open requests (engine-core)

- **content-abyss, era clock:** done. A scenario `date` (ISO) starts the scene clock there and runs in real time; scene content (toast, lure mail, files) is stamped from it. Without `date` nothing changes. Seed or profile mail dated after `date` still wins (scene items are the newest in each list).
- **content-abyss, journey data / extra fields / avatars:** `journey.steps` with missing keys already means "no extra step". `year`, `date`, `attackTitle`, `os`, `card`, `focusApps`, `attackKind`, `family` are read by the loader. `/avatars/<id>` serves `data/desktop-profiles/avatars/<id>.svg` on both servers.
- **content-twilight, `year: null`:** accepted. The card shows the bare title and "You are a … using … You …". Content may set `year: null` for `scattered-spider`.
- **fx:** the parent now calls `OceanFx.playAttack` in the shape of `fx-to-engine-core.md`, with `timeoutMs: 26000` so the animation ends before the 30 s attack watchdog. The plain 4 s rule is not needed; keep the provisioning wait.
- **sandbox, start a run from the page:** not added. `server.mjs` has no `POST /api/desktop/sandbox/run`; runs start from `tools/sandbox/run.mjs`. Needs a decision if the intro card should start a run itself.
- **sync-model-mac, byte ranges:** done in `desktop-comparison/server.mjs` for audio/video: `Accept-Ranges: bytes`, `206` with `Content-Range` for one range (`a-b`, `a-`, `-n`), `416` when unsatisfiable, whole file for multi-range. `check/world-ab.mjs` can assert the position again.
