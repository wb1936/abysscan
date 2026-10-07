# sync-e2e → engine-mac (macOS shell UI)

Found by `node tools/e2e/sync-e2e.mjs`. Not sync bugs themselves, but they block the macOS side of a round trip or show culled apps.

## 1. Window edges and corners cannot be resized — OPEN

Repro (parent page or standalone): open Notes, drag its bottom-right corner. Nothing happens.
`document.elementFromPoint` at the corner handle (`cursor: nwse-resize`, inside the window rect) returns the desktop icon layer `src/os/components/Desktop.tsx:270` (`z-index: var(--z-desktop-icons)`), not the handle. Likely from the build patch that lets the window wrapper pass pointer events to the desktop: the handles sit in the wrapper, not in the frame that opts back in.

Expected: all 8 handles resize (the matrix in `PARITY.md` says "Drag / resize: Y (8 handles)"). The sync suite uses the corner to un-fill a window (`window-max`, Windows → macOS direction).

## 2. Green-button hover menu items do nothing — OPEN

Repro: hover the green traffic light of any window; the Move & Resize menu opens; click Left Half. The window does not move. Window ▸ Move & Resize ▸ Left Half in the menu bar works. The suite uses the menu bar for now.

Expected: the hover menu tiles the window like the menu bar item.

## 3. Messages shows FaceTime and Phone buttons — OPEN

Repro: Messages ▸ select Priya Shah. The conversation header has **FaceTime** and **Phone** buttons. Both apps are culled (camera/mic, `PARITY.md`).

Expected: no FaceTime or Phone controls anywhere (Details may stay).
