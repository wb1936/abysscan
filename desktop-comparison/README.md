# Training desktops

There is **one Windows 11 desktop and one macOS desktop**. There are no alternative shells or skins.

| Desktop | Served from | Source | Build |
|---|---|---|---|
| Windows 11 | `previews/win11-final/` | `win11-final/` (Win11React, CC0, React 18 + Redux, Vite) | `cd win11-final && npm run build` |
| macOS | `previews/macos-final/` | `make-macos-final.mjs` over the private mirror `sources/kimi-macos27/`, plus `previews/macos-final/src/` | `node make-macos-final.mjs` |

Start everything with `node tools/start-desktops.mjs` from the project root (app on 4173, shells on 4189). `start.bat` here starts only the shell server; `http://127.0.0.1:4189/` shows both desktops side by side. The architecture, rules and checks are in [`docs/desktop-parity/README.md`](../docs/desktop-parity/README.md).

## What the server serves

`server.mjs` binds only 127.0.0.1:4189 and serves a fixed static inventory: `index.html`, `previews/win11-final/`, `previews/macos-final/`, `previews/ocean-scenes.js` and `previews/ocean-fx.js`. Everything else returns 404, including `sources/` and `archive/`. It has no training or cloud backend.

The shells get a strict CSP (`connect-src 'self'`, `frame-src 'none'`, `frame-ancestors 'self' http://127.0.0.1:4173`) and a permissions policy that denies camera, microphone, geolocation, display capture and clipboard access. This is browser/local evaluation isolation, not a VM or a general-purpose hostile-code sandbox.

## Folders

- `sources/kimi-macos27/`: private build input for `macos-final` (Kimi macOS 27 mirror, no verified licence, private local use only). Not served. Re-fetch with `download-kimi-macos27.mjs` (refuses to overwrite), then `make-kimi-macos27-hooks.mjs`.
- `archive/`: the superseded comparison shells, skins, v2 bridge, vendor libraries and their scripts and tests. Not served. See [`archive/README.md`](archive/README.md).

## Licences

- Windows 11: Win11React project code is CC0-1.0. Included libraries, fonts, Microsoft branding and artwork retain their own rights.
- macOS: the Kimi base has no verified licence and is for **private local use only**. Public deployment needs rights clearance or a replacement shell.
