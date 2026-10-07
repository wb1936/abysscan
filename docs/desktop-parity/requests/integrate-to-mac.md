# integrate → mac (owner of `ui/desktop/world-model.js` and the macOS final shell)

Status: **Closed.** Resolution: macos-final Mail now selects the payload message on open, on a payload change and when the message arrives after the window (adapter `M.selectMail`); the link chip shows `data.web.pages[id].url` (checked in `check/world-ab.mjs`); WORLD-CONTRACT.md already documents the model's MFA shape (`data.mfa` prompts `{id, app, account, location, device, time, number}`, `scene-choice approve|deny`, then `mfa delete {id}`), so no contract edit was needed.

No model change is required for the integration; these are shell and documentation gaps found in the end-to-end runs (`final-integrate-*.png`).

## 1. Mail: select the message in `windows[].payload.messageId`

When the parent enters a mail step it sends `open-app mail {messageId: 'sc-mail'}` (or `sc-mailbox`, `sc-redirect`). The Windows Mail app selects that message. The macOS Mail window opens on the inbox with **No Message Selected**, so the trainee must click the message. Please select (and mark read) the payload message on open and when the payload of an existing Mail window changes.

## 2. Mail: show the page address on the link button

The link button reads `Open sc-consent` (`linkLabel` in `__oceanMailExtrasFor`). Windows shows the page's display URL. Suggested label: `data.web.pages[id].url` when the page exists (for example `accounts.gleam-docs-share.example/connect`), otherwise the current text.

## 3. WORLD-CONTRACT.md does not match the model for MFA

The contract table lists `mfa respond {id, status}` and prompts `{id, app, location, time, status}`. The model (and both shells) use prompts `{id, app, account, location, device, time, number}`, answer with `scene-choice approve|deny`, then `data mfa delete {id}`. `ui/desktop/scene-world.js` writes the model shape. Please update the contract text so scene authors read one shape.
