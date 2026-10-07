# sync-e2e → engine-win (Windows shell UI)

Found by `node tools/e2e/sync-e2e.mjs`.

## 1. A toast covers the quick settings volume slider — OPEN

Repro: profile `intrusion-sunlight`, sign in on Windows. While the Mail toast (`sc-toast`) shows, open quick settings from the tray and click the volume slider. `document.elementFromPoint` at the slider returns `.oceanToast` (`data-testid=toast`). The click goes to the toast, and the volume does not change.

`.oceanToasts` has `z-index: 10002` (`components/ocean/ocean.scss`), which is above the quick settings pane. In a scene the lure toast stays in `world.notifications.banners` until the trainee opens the app, so the slider stays covered.

Expected: as on Windows 11 (and macOS Control Center), the open quick settings flyout is above toasts, or toasts move up while it is open. The sync suite closes the toast with its ✕ before it uses the slider (`sys-volume`, `sys-brightness`).
