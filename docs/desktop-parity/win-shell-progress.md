# win-shell progress (final Windows shell, Win11React CC0 rebuild)

## GOAL

High-quality Windows 11 desktop rendering one parent-owned world (WORLD-CONTRACT v3) with the macOS parity shell features, fully offline, with theme, wallpaper, accent, enabled apps, user and hosted data changeable at runtime.

## DONE WHEN

- `npm run build` (in `desktop-comparison/win11-final`) writes `desktop-comparison/previews/win11-final/`.
- That build renders inside `<iframe sandbox="allow-scripts">` with zero non-loopback requests.
- Shell features from PARITY.md work and are screenshotted.
- Changing `world.sys` theme / wallpaper / accent and `world.installed` at runtime through the adapter re-renders without reload (before/after screenshots).

## Status: met (42/42 automated checks, real build with win-apps components)

| Area | Result | Evidence (`docs/desktop-parity/screens/`) |
|---|---|---|
| Strip external services | firebase, sentry, tauri, widgetbot, crowdin, i18n HTTP backend + detector, PWA, react-scripts, react-player, axios removed from `package.json`; English bundled (`src/utils/i18n.js`); no language switch; weather/news fetches gone; culled apps not imported; culled icons, Store brand art and OOBE art deleted from the output | 0 external requests in every run |
| Seams | `window.__win11`, `world` reducer, registry merge, `window.__oceanEmit` | `requests/win-shell-ready.md`, `requests/win-shell-to-win-apps.md` |
| Lock / sign-in | depth wallpaper photo look, 8 rem clock, hint, training user from `world.user`, unlock chime | `final-win-shell-01-lock.png`, `-02-signin.png` |
| Boot / sleep / off / restart | driven by `world.phase`; windows kept across sleep | `-25-boot.png`, `-23-sleep.png`, `-24-off.png`, `-22-power-menu.png` |
| Desktop icons | from `fs` folder `desktop`, drag → `set-desktop-pos`, drop on Recycle Bin → trash, rename, keyboard Enter/Delete/F2 | `-03-desktop.png`, `-04-desktop-menu.png` |
| Context menus | desktop (view, sort → positions, new folder/text, display, personalize, next background, terminal here), icon, bin, taskbar jump list (pin/unpin, full screen, close) | `-04`, `-19-taskbar-menu.png` |
| Start + search | pinned (installed), all apps A–Z, recommended = recent files, power menu; search over apps, files, settings pages, actions, math | `-05-start.png`, `-06-search-math.png`, `-07-search-files.png` |
| Quick settings | Wi-Fi, Bluetooth, Focus, Battery saver, Dark mode, Night light (amber overlay), brightness overlay, volume + mute, all bound to `sys` | `-08-quick-settings-nightlight.png`, `-08b-brightness-40.png` |
| Notifications | toasts (focus suppresses, chime, auto-dismiss), centre history + clear, calendar with month navigation and agenda from `data.calendar` | `-09-toast.png`, `-10-centre.png` |
| Windows | frames from `world.windows`: drag, 8-way resize, edge snap, snap-layouts flyout, maximise, minimise, fullscreen (Alt+Enter/F11), z-order, focus | `-16-snap-layouts.png`, `-17-snapped.png`, `-18-fullscreen.png` |
| Task view / switcher / show desktop | Task view button + Ctrl+↑; Ctrl/Alt+\` (and Ctrl/Alt+Tab where allowed); corner sliver + Ctrl/Alt+D toggles | `-14-task-view.png`, `-15-switcher.png`, `-20-show-desktop.png` |
| Taskbar overflow | width budget from measured tray + widget pill: search pill → icon, then tighter spacing, then a chevron flyout; the focused app always stays in the strip. Verified with all 21 apps pinned at 1024, 1280, 1440 and 1920, centred and left-aligned (`desktop-comparison/win11-final/verify/taskbar.mjs`, all pass) | `-40-taskbar-<width>-<align>.png`, `-41-taskbar-overflow-1024.png`, `-41-taskbar-overflow-1280.png` |
| Widgets | offline weather (fictional), calendar, To Do (toggle intent), simulated watchlist | `-21-widgets.png` |
| Settings | Personalisation (theme, 8 accents, 5 depth wallpapers + stock + custom URL), Accounts (`world.user`), System/Bluetooth/Network/Accessibility bound to `sys`, Windows Update page embeds the canonical `updates` app | `-11-settings-personalisation.png`, `-12-settings-accounts.png`, `-13-settings-windows-update.png` |
| Sounds | Web Audio synth: chime, unlock, error, trash; honours volume/muted | check "unlock sound synthesised" |
| Adapter | `src/ocean/adapter.js`: `OceanWorldAdapter {shell, apps, apply, onIntent, ready}`, bridge v3 when `?oceanShell=1`, standalone uses the bundled shared `ui/desktop/world-model.js` | checks "bridge v3 ready", "intents posted to parent" |
| Runtime change | theme dark→light, accent blue→orange, wallpaper → abyss, 4 apps uninstalled, then `wallpaperUrl` | `-30-runtime-before.png`, `-31-runtime-after-theme-wallpaper-accent-installed.png`, `-32-runtime-wallpaperUrl.png` |

## How to run

```sh
cd desktop-comparison/win11-final
npm install          # once
npm run build        # → ../previews/win11-final/
```

Open through the comparison server (`node desktop-comparison/server.mjs`, then `http://127.0.0.1:4189/previews/win11-final/index.html`), or embedded with `?oceanShell=1` behind the v3 handshake (`requests/win-shell-to-parent.md`).

Verification: `npm run verify` in `desktop-comparison/win11-final` (see `verify/README.md`): loopback server + harness parent page + shell, taskbar and apps suites against the production build (playwright-core, every non-loopback request aborted).

## Finalisation (win-finalize)

- `prebuild` / `prestart` run `src/ocean/sync-world-model.mjs`; `npm run check:world` (also step 1 of `npm run verify`) fails on stale copies. The adapter and `world` reducer both read the vendored seed copy.
- Removed: `installApp` shim, `axios`, upstream `.bak`/i18next/files reducer/`dir.json`/`news.json`/`history.json`/`bin.js`/`draft.jsx`, `src-tauri`, Firebase/Crowdin/Heroku config, and culled public files (OOBE, Store art, fonts, locales, culled app icons) at the source, so `vite.config.js` no longer deletes them after the build.
- Installed-only: app shortcuts of uninstalled apps are hidden on the desktop and in File Explorer; checked with Start and desktop in `verify/shell.mjs`.
- Polish: desktop label shadow, dark Start placeholder, quick-settings gear in light theme, larger quick tiles glyphs, Start recommended names, task-view close button, Explorer text-file icon, Settings night-light glyph, notification centre fits 800 px tall screens. Evidence: `screens/final-winfin-*.png`.
- Results on the production build: shell 44/44, taskbar all pass, apps 63/63, polish 0 errors; zero non-loopback requests.

## Known limits

- Task view and switcher cards show the app icon, not a live window thumbnail.
- Ctrl+Tab / Alt+Tab are often taken by the browser or OS; Ctrl/Alt+\` is the reliable switcher key inside the iframe.
- Desktop positions snap to an 8 px grid, not a Windows icon grid.
- Microsoft-style icon and wallpaper art from Win11React stays private evaluation material (see `desktop-comparison/README.md`); the five depth wallpapers and the boot mark are original SVGs.
