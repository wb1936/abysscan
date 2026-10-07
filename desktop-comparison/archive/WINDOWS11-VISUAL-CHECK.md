# Windows 11 visual comparison — ready for user review

The user rejected the earlier Windows-like/CSS-skin samples and requested an actual Windows 10/11-style desktop, visually checked before completion. Win11React is now the first/default comparison entry at http://127.0.0.1:4189/ . This is not a real Windows OS or integration with the training backend.

## Evidence

Actual 1440×900 screenshots were captured AND inspected for the upstream demo and the locally downloaded, sandboxed preview:
- `.playwright-mcp/windows11-local-desktop.png`: Windows 11 bloom wallpaper, desktop icons, centered taskbar, no missing visible icons.
- `.playwright-mcp/windows11-local-explorer.png`: Explorer toolbar, breadcrumb, navigation tree, folder grid and controls.
- `.playwright-mcp/windows11-local-start.png`: centered Start panel with pinned apps and recommended items, over the working Explorer.
- `.playwright-mcp/windows11-local-floating-explorer.png`: restored non-maximized Explorer over the desktop.

Browser interactions covered simulated lock-screen dismissal/sign-in (no password), the About disclosure, Explorer opening, Start toggling, maximize/restore and minimize/taskbar reopening. Parent root scroll width equaled viewport width 1440. A visible-image check returned no broken visible images. The iframe still has only `sandbox="allow-scripts"`; no same-origin or camera/microphone permission was granted.

301 original files passed SHA-256 comparison. Seven essential static routes passed HTTP checks. A static public-locale preflight and raw/encoded ampersand filenames were corrected and tested; nonpublic routes stayed refused. These are local/source/browser checks, not upstream feature certification, production security review or VM isolation proof.

## Limitations

- Heavy compared with basic window managers: main JS is about 2.19 MB decoded plus about 91 KB CSS; the mirrored collection is about 8.64 MB including assets, fonts, license and calendar helper. No packages were installed or built.
- External embedded browsers, messaging, media, fonts and remote integrations are blocked. Expected CSP console errors remain for blocked third-party favicons/resources; a dormant upstream undefined-icon request also remains. This is not a claim that every bundled app works offline.
- Project code license is CC0-1.0. Third-party libraries/assets and Microsoft branding/artwork are separate. Original notices and source manifest are retained. Private evaluation only; public redistribution requires an asset/license review.
- Empty cookie and memory-only storage shims make this restricted preview work without granting same-origin access; reset/switch discards state.
- One test originally expected en-US translations, but upstream also returns404 there; the provided en fallback was verified instead. The failed test evidence was retained; no claim of a passing initial test.
- LSP diagnostics could not run because the default relevant servers are unavailable. Node syntax/HTTP and actual visual checks were used; no LSP pass claimed.

Only the exact parent-owned static comparison listeners were restarted through independently reviewed ownership/creation-time guards. The ocean application/launcher, older previews, externally managed gallery and paused cloud goal were not changed. No provider resources or live training backend were used.

Subjective visual assessment: fidelity8.8/10, legibility8.4/10, interaction8.2/10; overall8.5/10 for this comparison scope (S1.2). This is parent judgment, not user acceptance.
