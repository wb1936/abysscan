# sync-e2e → sync-model-mac (macOS adapter bindings)

Found by `node tools/e2e/sync-e2e.mjs` (real clicks in both shells, OS switch between steps). Re-test command per item below.

## 1. A filled (zoomed) macOS window is not "maximised" on Windows — OPEN

Repro: `node tools/e2e/sync-e2e.mjs window-max` (macOS → Windows direction).
1. macOS: open Notes, double-click its title bar. The window fills the screen.
2. World: `set-rect {0,0,1000,600}`, `mode: 'normal'`.
3. Switch to Windows: the Notes window fills the screen but its caption shows **Maximise**, not **Restore**. The trainee cannot restore it with the caption button (Restore would return to the pre-zoom size).

Expected: the macOS Fill gesture (title-bar double-click with `dblClickTitlebar: 'fill'`, Window ▸ Fill, the green-button Fill item) sends `maximize`, so Windows shows Restore and restoring returns the earlier rect. A second title-bar double-click on a filled window sends `restore` (macOS toggles zoom).

## 2. macOS cannot uninstall an app — OPEN

Repro: `node tools/e2e/sync-e2e.mjs store` (macOS → Windows direction).
The App Store shows only **Open** for an installed training app; Launchpad and Finder ▸ Applications have no Move to Trash for apps; the adapter never emits `uninstall` (`watchApps` emits `install` only). Windows uninstalls from Store ▸ app page ▸ Uninstall and Library.

Expected: one macOS gesture uninstalls a non-core app and sends `{kind: 'uninstall', app}`: for example an App Store app page / Purchased list **Uninstall**, or Launchpad's jiggle-mode delete. `files` and `settings` stay core.

## 4. Browser history: macOS shows its own entry, not the world's — OPEN

Repro: `node tools/e2e/sync-e2e.mjs --scenarios cambridge-analytica` (also `cisco-2022` and every scenario whose step opens a scene page).
When the scene opens a `scene:` page in the browser, the world's `data.browser.history[0]` gets the parent's entry, while macOS Safari shows a native one. After the OS swap, `assertSynced` (macOS) reports:

```
/data/browser/history/0/id: shell "h-muygqgdb-1" vs world "h-muygqg8bro7n"
/data/browser/history/0/time: shell "2026-10-07T18:50:38.303Z" vs world "…"
```

Windows matches the world at the same step. Affects 19 of the 39 scenarios in `data/desktop-profiles`: every one with a `consent`, `signin`, `payment` or `mfa` page step (0ktapus-2022, ap-2013, aurora-2010, bec, cambridge-analytica, cisco-2022, colin-powell-2016, deception-midnight, evilproxy, ft-2013, great-cannon-2015, guardian-2013, instagram-ransom-2021, lapsus-mfa-fatigue, ledger-connect-kit-2023, likejacking, lockbit-3-drive-by, midnight-blizzard-2023, password-only-quishing). Scenarios without a browser step pass.

Likely cause (from reading `src/adapter.js`, not confirmed by a probe): `apply()` runs `applyData` (Safari history := world history) before `applyWindows`. `applyWindows` then opens Safari on the `scene:` page, and Safari records a native visit (`h-<time>-1`) during `apply`. `emit` drops it (`applying` is true), and `base = snapshot()` is taken afterwards, so the drift is never sent or reverted. One fix: re-apply `history` (and bookmarks) after `applyWindows`, or make the Safari visit hook a no-op for a URL already first in the world's history.

Expected: Safari's history is the world's `data.browser.history` (ids and times from the world). A native visit sends `visit` and then shows the entry that the world returns, never a locally stamped one.

## 5. A banner the hidden macOS shell timed out stays in the world — OPEN

Repro: `node tools/e2e/sync-e2e.mjs window-move` (profile `intrusion-sunlight`; sign in on Windows, swap to macOS). `assertSynced` (macOS):

```
/notifications/banners/0: shell undefined vs world {"id":"sc-toast","app":"mail","title":"Cove Legal",…}
```

Both shells receive the first world at load. The hidden macOS shell's own banner timer then marks `sc-toast` as dismissing. `emit` drops the resulting `notify-dismiss` because the shell is not active (`active === false`), so the world keeps the banner and Windows still shows it, while macOS shows none from then on.

Expected: macOS shows exactly `world.notifications.banners`. Options: no native banner timer while inactive; or, on `world-active: true`, re-apply notifications (`forced.add('notifications')`), so the banner shows again and then times out while visible, sending the dismiss.

## 6. macOS-only notifications go into native history, not the world — OPEN

Repro: `node tools/e2e/sync-e2e.mjs mail-draft` (macOS **Send** = kept in Drafts) or `store` (App Store **Get**). `assertSynced` (macOS):

```
/notifications/history/0/id: shell "ntf-muyhxhru-1" vs world "n-welcome"   (app mail, title "Not sent")
/notifications/history/0/id: shell "ntf-muyhzm56-2" vs world "n-welcome"   (app store, title "Calculator")
```

`src/adapter.js` `sendMail` calls `M.notify.getState().push(… 'Not sent' …)`, and the App Store install path pushes its own notice (also Activity Monitor "Access is denied"). These enter Notification Center history only on macOS. Windows never shows them, and they survive every later apply because the history section is only re-applied when the world's notifications change.

Expected: either these notices are transient (a banner or HUD outside `M.notify` history), or they go through the world. There is no shell intent to add a notification today, so transient is the contract-safe choice. Windows shows "Not sent" as an in-app notice.

## 3. Reminders ▸ Completed lists no rows — OPEN

Repro: standalone `previews/macos-final/index.html` (or `node tools/e2e/sync-e2e.mjs reminders`, macOS → Windows direction).
Open Reminders ▸ Completed. The header says "2 completed reminders" but the list is empty (the seed's "Water plants" and any reminder completed on Windows are missing). The Today widget does show the completed one.

Expected: Completed lists every `done` reminder, so a reminder completed on Windows is visible on macOS. Possibly the adapter's `completedAt: Date.now()` on every apply, or the list's hide-completed animation.
