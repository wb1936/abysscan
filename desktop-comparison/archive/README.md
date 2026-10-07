# Archive: superseded desktop shells

Everything here is **superseded and not served**. The project has exactly one Windows 11 desktop (`previews/win11-final/`, source `win11-final/`) and one macOS desktop (`previews/macos-final/`, built by `make-macos-final.mjs`). `server.mjs` serves only those two shells, the scene scripts and `index.html`.

The files were moved here unchanged. Relative paths inside them (for example `../server.mjs` in the archived tests) point at their old locations, so they do not run from here.

| Path | What it was |
|---|---|
| `previews/windows11/` | Win11React mirror (CC0), the v2 Windows backdrop. Superseded by `win11-final`. |
| `previews/mac/` | StarKnightt single-file macOS template (MIT), the v2 macOS backdrop. Superseded by `macos-final`. |
| `previews/vanilla/` | Vanilla Desktop OS, a Windows-like template evaluated in the comparison page. |
| `previews/kimi-win11/`, `previews/kimi-windows11/` | Kimi Windows mirrors evaluated during shell selection (unlicensed, private only). |
| `previews/ocean-bridge.js`, `ocean-skin-win.js`, `ocean-skin-mac.js`, `ocean-apps.js` | Protocol-v2 bridge, skins and in-frame apps injected into the v2 shells with `?oceanShell=1`. Replaced by world-contract v3 adapters in both final shells. |
| `vendor/` (`7/`, `98/`, `xp/`, `winbox.js`, `jspanel.*`) | CSS skins and window-manager libraries shown in the comparison demo. |
| `licenses/` | Licence notices for the archived vendor files and templates. |
| `comparison-index.html`, `demo.html`, `demo.js` | The old comparison page with a selector of alternatives, and its demo shell. |
| `download*.mjs`, `downloads.json`, `adapt-kimi-windows.mjs`, `prepare-previews.mjs` | Fetch, provenance and adaptation scripts for the archived mirrors. |
| `restart-owned-gallery*.mjs`, `logs/` | One-time restart helpers and logs for the old comparison gallery. |
| `WINDOWS11-VISUAL-CHECK.md` | Visual check notes for the Win11React mirror. |
| `tests/` | Tests for the v2 bridge, skins, apps and comparison routes (`desktop-comparison`, `ocean-apps`, `ocean-skins`). Not part of `node --test tests/*.test.mjs`. |

The macOS build input is not archived: it is the private mirror `../sources/kimi-macos27/` (also not served).
