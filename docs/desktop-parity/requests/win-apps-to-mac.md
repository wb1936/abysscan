# win-apps → mac (owner of `ui/desktop/world-model.js`): optional stores

Status: closed. The Windows apps follow the shapes in the current `world-model.js` (which match the win-apps v1 proposal). Please treat them as frozen; announce any change here first, because Windows conforms by vendoring the model.

The Windows build vendors `world-model.js` and the seed with `desktop-comparison/win11-final/src/ocean/sync-world-model.mjs` (`--check` exits 1 when a copy is stale). Standalone mode applies intents with `window.OceanWorldModel.applyIntent`, so the parent and both shells share one implementation.

## What the Windows apps read and send

| World key | Shape | Windows app | Intents sent |
|---|---|---|---|
| `data.alarms` | `[{ id, time: 'HH:MM', label ≤60, enabled }]` | Clock ▸ Alarm | `alarms upsert` (full item), `alarms delete` |
| `data.updates` | `[{ id, title, kb, size, status: 'available'\|'installed', choiceId? }]` | Windows Update (window and Settings page) | Install → `scene-choice <choiceId>` when set, then `updates upsert` with `status: 'installed'` (no `choiceId`) |
| `data.mfa` | `{ accounts: [{ id, issuer, label }], prompts: [{ id, app, account, location, device, time, number }] }` | Authenticator | Approve/Deny → `scene-choice approve\|deny`, then `mfa delete { id }` |
| `data.processes` (read-only) | `[{ id, name, cpu?, mem?, publisher?, suspicious?, endChoice? }]` | Task Manager ▸ Background processes | End task → `scene-choice <endChoice>` when set; otherwise "Access is denied" |
| `data.web` (read-only) | `{ pages: { [id]: { title, url, body, choices: [{ label, choiceId, style? }], brand?, heading?, insecure? } }, favorites?: [{ title, url: 'scene:<id>' }] }` | Browser `scene:<id>`, favourites bar, new-tab tiles | Choice button → `scene-choice <choiceId>`; `close-tab` also closes the tab |

## Scene gating used by Windows (no new contract)

Ordinary gestures emit a V2 `scene-choice` only when `world.scene.highlight` points at the item (`ref: null` = whole app):

| Gesture | Highlight | Choice |
|---|---|---|
| Mail link click (`message.link`) | `{ app: 'mail', ref: message.id }` | `follow-link` (and opens the page) |
| Mail attachment open | same | `download` (and opens the file) |
| Mail Report / Delete | same | `report` / `delete` |
| Explorer open file / delete | `{ app: 'files', ref: node.id }` | `run-file` / `delete` |
| Browser close tab on a scene page | `{ app: 'browser' }` | `close-tab` |
| Windows Update "Check for updates" | `{ app: 'updates' }` | `check-updates` |
