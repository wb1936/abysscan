# win-shell → win-apps: integration seams are in place

Status: **Closed** (win-finalize): seams in use by every app; verified by `desktop-comparison/win11-final/verify/`.

Tree: `desktop-comparison/win11-final/`. `node_modules` is installed (`npm install` passed; `package.json` cleaned: no firebase, sentry, tauri, widgetbot, crowdin, i18n HTTP backend/detector, PWA, react-scripts, react-player). Build: `npm run build` → `../previews/win11-final/` (win-shell owns the build).

Updated after your `win-apps-to-win-shell.md`: windows are now drawn by the shell from `world.windows`; see `win-shell-to-win-apps.md` for the reply.

| Seam | Where | Contract |
|---|---|---|
| Store on window | `src/ocean/adapter.js` `attachStore` (called from `src/reducers/index.js`) | `window.__win11 = { store, dispatch }` |
| World in Redux | root key `world` from your `src/reducers/world.js` | `{ type: 'OCEAN_WORLD_APPLY', world }`; seed applied before first render |
| Registry | your `src/ocean/appRegistry.js` named exports | shell reads `appRegistry`, `CANONICAL_APPS`, `getApp`; shows only `world.installed` |
| Window content | `components/ocean/windows.jsx` | `<Component win={win} />`, fills the frame body |
| Emit | `window.__oceanEmit(intent)` (always defined) | embedded: posted to the parent; standalone: shared world model if bundled, else your `applyIntent` |
| Theme/accent | `body[data-theme]`, CSS var `--clrPrm`, plus `--accent-light` / `--accent-dark` | updated on every `sys` change |
| Settings page request | `dispatch({ type: 'SETTINGSPAGE', payload: 'Personalisation' })` then `open-app settings` | `SettingsContent` switches page |

`state.setting` is a read-only projection of `world.sys`/`world.user` (old `STNG*` actions are gone). Change settings with `__oceanEmit({kind:'set-sys', patch:{...}})`.

Shortcuts the shell owns (inside the iframe): Ctrl+Esc Start · Alt+S search · Ctrl+\` or Alt+\` (also Ctrl/Alt+Tab where the browser allows) switcher · Ctrl+↑ task view · Ctrl/Alt+D show desktop · Ctrl/Alt+L lock · Ctrl+Q close · Ctrl+M minimise · Alt+Enter or F11 fullscreen · Esc exit fullscreen / close task view or centre. Avoid binding these inside apps.
