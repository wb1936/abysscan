# Desktop fork acceptance

## Delivered direction

The operator specified **0BSD**, authorized reuse of the existing desktops, and requested forks that preserve or improve their visual quality and functionality. Both targets now use the **complete existing shell baseline**, not reduced replacements or placeholder app registries. Original notices and provenance remain with the copied sources.

| Fork | Runtime output | What is preserved / improved |
|---|---|---|
| `C:/SyncedProjects/Software/Desktop/macOS/` | `dist/` | Existing macOS bundle, visuals, media, 21 apps, native stores, scene hooks and 78 fail-closed build patches. Adds stricter inbound v3 world-message validation, notification reconciliation after hidden timers/OS switches, and standalone build/server. Earlier clean-room candidate is recoverable under `archive/clean-room-candidate/`. |
| `C:/SyncedProjects/Software/Desktop/Windows/` | `dist/` | Existing Win11React/parent 21-app shell, original icons, wallpaper and settings art. Adds validated v3 bridge, bundled lit creatures/fictional avatars, correct avatar MIME and standalone launcher. Earlier neutral art remains optional with `?neutralArt=1`. |

Start either fork with its own `start.bat`. macOS defaults to `http://127.0.0.1:4189/`; Windows defaults to `http://127.0.0.1:4191/` (4190 is browser-blocked), so they can run together. The standalone seed is fictional. Abysscan supplies the parent scene controller during integrated testing.

The user's 0BSD statement is the task-level reuse assurance. See the forks' `PROVENANCE.md` / `RIGHTS.md` for source records and retained third-party notices; copied Windows notices identify CC0/MIT. This record does not replace those notices or claim exclusive ownership.

## Checks completed

| Check | Result / scope |
|---|---|
| Parent source tests after adding fork mounts | **1,036 passed, 5 skipped, 0 failed**. |
| Local mount/public-shell regression tests | **11/11 passed**: canonical routes, headers, excluded folders, traversal and symlink protection, unchanged public-shell switch. |
| Original desktop baseline integration | **105/105 passed**. |
| Final rebuilt fork pair mounted together | **105/105 passed**: parent bridge, native gestures, safe/attack/replay flows, OS switches and no non-loopback requests. **964/964 also passed across all 42 fish scenes** with both final artifacts selected. |
| Corrected fish-scene suite on original baseline | **964/964 passed across 42 scenes**. Removed an always-true starting-OS assertion and added a real switch-OS assertion. |
| macOS fork + original Windows | **964/964 passed across 42 scenes**, parent-run. |
| Windows fork + original macOS | **964/964 passed across 42 scenes**, worker-run with the parent harness. |
| macOS standalone / bridge / world / polish / effects | Worker reported **22/22**, **7/7**, **40/40**, **28/28**, **28/28**; post-boundary-change generated world round trips **15/15**. |
| Windows standalone suites | Worker reported 5 focused tests; inherited shell **44/44**, apps **63/63**, sync **67/67**, generated round trips **16/16**, polish **28/28**, scene **37/37**, plus taskbar checks. |
| Visual comparison | macOS: 41/42 runtime files byte-identical before the sync fix, with only its authored adapter changed. Windows: parent independently compared 16 matched screenshot pairs; 10 differed in at most 0.004% of pixels above 12/255, and the full range was 0.003–1.089%. None was strictly pixel-identical; the earlier worker report rounded small differences away. Parent inspected desktop/app and paired Settings captures; the preserved layout and visual quality were consistent. |
| Strict parent cross-OS sync (`notes,mail-read`) | **5/5 passed with both final forks**: note creation/editing and mail read state in both directions, plus whole-world snapshot equality after every case; no non-loopback requests. The inherited macOS banner drift is fixed, not ignored. |
| Deterministic notification regression | Worker reported **10/10 passed**: inactive timer removal, unchanged world apply, activation without a world push, same-revision resend, active dismissal and accepted dismissal persistence. |
| Quick shared-world bridge smoke | Passed against both final `dist/` artifacts using the allowlisted server; 21-app handshake, sign-in intent, matching file/mail state, no page errors or external requests. |
| Diagnostics | Node syntax checks and source tests passed. Configured LSP servers were unavailable, including Biome; install the configured executable or update its command in `pi-lsp.json` to enable that check. |

These checks do **not** establish complete 60-scenario coverage, full 21-app end-to-end editing parity, mobile/browser/GPU coverage or live deployment. Headless Chromium was used. Source-tested containment and inference-ledger changes have not been deployed or retested with real malware here.

## Reversible local acceptance

The local comparison server accepts explicit build-directory overrides without overwriting the current preview outputs:

```sh
E2E_MACOS_SHELL_ROOT="C:/SyncedProjects/Software/Desktop/macOS/dist" \
E2E_WINDOWS_SHELL_ROOT="C:/SyncedProjects/Software/Desktop/Windows/dist" \
SHOTS_DIR="<temporary screenshot directory>" \
node tools/e2e/desktops-e2e.mjs
```

Use the same environment variables with `tools/e2e/fish-scenes-e2e.mjs` and `tools/e2e/sync-e2e.mjs`. Set distinct `E2E_PARENT_PORT` and `E2E_SHELLS_PORT` when running suites concurrently.

The chosen artifacts retain `/previews/macos-final/` and `/previews/win11-final/`. Scenes, creature sprites and avatars still come from the parent. Only the local comparison/E2E server reads these root variables; they do not change the public-shell loader or live deployment. External roots must be absolute local directories with a regular `index.html`; archive/test/dependency folders and symlink entries are not added to the route allowlist.

`tools/e2e/fork-candidates-smoke.mjs` is an optional quick shared-world/v3 smoke using the same allowlisted comparison server. Its defaults now point to both `dist/` outputs. Set `PLAYWRIGHT_CORE` and `CHROME_PATH` to installed local tools if needed. This smoke is not a substitute for the integration and sync suites.

## Remaining integration steps

1. The requested full-baseline forks and the tested local acceptance checks are complete. Parent independently verified both forks' vendored model and seed hashes match the current world contract. Keep those copies aligned on future contract changes.
2. Broader acceptance remains separate: all 60 authored scenarios and exhaustive editing of all 21 apps were not rerun. The focused sync result is not a claim that every shared field has exhaustive UI coverage.
3. Retain screenshot evidence and repair authored source before rebuilding; do not hand-edit generated bundles. The parent sync harness now waits for the acknowledged new Windows note/editor rather than typing into the old keyed editor during creation. The real world assertions remain unchanged.
4. Keep any production switch, deployment or repository push separate from local acceptance. **None was performed by this fork work.** Existing previews and the live service remain unchanged; submission preparation remains on hold.
