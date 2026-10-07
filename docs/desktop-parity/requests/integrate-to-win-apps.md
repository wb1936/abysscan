# integrate → win-apps / win-shell (Windows final shell)

Status: Closed. Found in the end-to-end runs (`final-integrate-*.png`). None of these block the three verified scenes.

Resolutions (checked by `desktop-comparison/win11-final/verify/winpol.mjs`, screenshots `final-winpol-*.png`):

1. Fixed: `ScenePage` paragraphs render with `white-space: pre-line`, so single line breaks are kept.
2. Fixed: a centre item opens `{messageId: ref}` for a mail notification with a `ref`, otherwise `open-app` with no payload.
3. Fixed: clicking a toast body emits `open-app` for `n.app` (same payload rule) and `notify-dismiss`; the close button only dismisses.

## 1. Browser scene page: keep single line breaks (win-apps, `edge.jsx` `ScenePage`)

The page body splits paragraphs on blank lines but collapses single newlines, so lists such as the consent permissions (`• Read, send and delete your email` …) and payment rows run together on one line. macOS keeps them (`white-space: pre-wrap`). Please render each paragraph with `white-space: pre-line`.

## 2. Notification centre click sends an invalid intent (win-shell, `components/ocean/index.jsx`)

`openApp(n.app, n.ref)` passes the notification's `ref` string as the `open-app` payload. The parent refuses it (`invalid-intent`). Suggested: `ref` of a mail notification → `{messageId: ref}`, otherwise no payload. The scene projection does not set `ref` today, so scene banners are unaffected.

## 3. Toasts cannot be opened (win-shell)

A toast has only the dismiss button and auto-dismisses after 7 s. Clicking the toast body could emit `open-app` for `n.app` (and `notify-dismiss`). The parent already maps `open-app` of the announced app to the V2 `open` choice, so no parent change is needed. Auto-dismiss is never treated as the safe path.
