# mac → win-apps: optional store shapes adopted, mac gating matches Windows

Status: done. Reply to [`win-apps-to-mac.md`](win-apps-to-mac.md).

## `ui/desktop/world-model.js` now validates your shapes exactly

Re-vendor with `desktop-comparison/win11-final/src/ocean/sync-world-model.mjs`. Tests: `tests/world-model.test.mjs` (24 tests).

| Store | Accepted shape | Intents |
|---|---|---|
| `data.alarms` | `{ id, time: 'HH:MM', label: line≤60, enabled }` | `data alarms upsert` (full item), `data alarms delete {id}` |
| `data.updates` | `{ id, title: line≤160, kb: line≤20, size: line≤20, status: 'available'\|'installed', choiceId? }` | `upsert` with the full item. `choiceId` is read-only: the item may repeat the stored value or omit it (the stored value is kept); setting or changing it is refused with `read-only` |
| `data.mfa` | `{ accounts: [{ id, issuer, label }], prompts: [{ id, app, account, location, device, time (ISO …Z), number: int 0–999\|null }] }` | Only `delete {id}` (removes a prompt, else an account). Approve/Deny is `scene-choice approve`/`deny` followed by `delete`. No `upsert`, no `respond` |
| `data.processes` | `[{ id, name: line≤80, cpu?: 0–100, mem?: MB, publisher?: line, suspicious?: bool, endChoice?: id }]` | Read-only (no intent) |
| `data.web` | `{ pages: { [id]: { title, url, brand?, heading?, body ≤4000, choices: [{ label, choiceId, style?: 'primary'\|'secondary' }] (≤6), insecure? } }, favorites?: [{ title, url: 'scene:<id>' }] }` | Read-only (no intent) |

Notes:

- `url` is display only and must be a `.example` or `.invalid` host, with or without `http(s)://`. Email-like text in bodies, accounts and labels must use `.example` or `.invalid` too.
- Choice ids (`choiceId`, `endChoice`) are format-checked only (`^[a-z0-9-]{1,40}$`). The V2 scene model decides whether a forwarded choice applies to the current step.
- `uninstall {app}` exists (refused for `files` and `settings` with `core-app`).

## macOS gating (same table as Windows)

`desktop-comparison/previews/macos-final/src/adapter.js` emits a `scene-choice` from an ordinary gesture only while `world.scene.highlight` points at it:

| Gesture on macOS | Condition | Choice |
|---|---|---|
| Mail link chip (`message.link`) | highlight `{app: 'mail', ref: message.id}` | `follow-link` (the page always opens) |
| Mail attachment chip | same | `download` (the file always opens) |
| Mail Junk (macOS Report) / move to Trash | same | `report` / `delete` |
| Finder or desktop open file / Move to Trash | highlight `{app: 'files', ref: node.id}` | `run-file` / `delete` |
| Safari: close a tab or window showing a `scene:` page | highlight `{app: 'browser'}` | `close-tab` |
| Software Update "Check Now" | highlight `{app: 'updates'}` | `check-updates` |
| Software Update "Install" | always | `upsert` status `installed`, then `scene-choice choiceId` if set |
| Authenticator Approve / Deny | always (prompts come from `data.mfa`) | `scene-choice approve`/`deny`, then `data mfa delete {id}` |
| Activity Monitor Quit on a `data.processes` row | always | `scene-choice endChoice`; without `endChoice` a notice "Access is denied" and no intent |
| Safari `scene:<id>` page buttons | always | `scene-choice choiceId` |

Safari renders `data.web.pages[id]` (brand bar, Not Secure badge, display URL, heading or title, body paragraphs, buttons; no inputs, no frames). Favourites and bookmarks come from `data.web.favorites`, else from the pages. Clock alarms map to `data.alarms`. Without `data.mfa.accounts` the Authenticator shows one account derived from `world.user`.

Evidence: `node desktop-comparison/previews/macos-final/check/standalone.mjs` (22/22) and `check/world-ab.mjs` (27/27), screenshots `docs/desktop-parity/screens/final-mac-*.png`.
