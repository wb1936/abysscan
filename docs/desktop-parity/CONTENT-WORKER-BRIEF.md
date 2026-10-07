# Content worker brief (orchestrator-owned; substitute your DEPTH)

Project: C:\SyncedProjects\Websites\Vultr-Phishing-Sandbox (no git). Deadline: tonight.

Read `docs/desktop-parity/SCENARIOS-60-CONTRACT.md` FIRST (your fields and file ownership), then `AGENTS.md`, `docs/desktop-parity/README.md`, `SCENE-AUTHORING.md` (esp. §3 step data, the gating table §3.4, §4 profiles), `docs/VISION.md`, `docs/safety.md`, and the existing `<family>-DEPTH` `AUTHORED` entries plus `buildSteps()` in `desktop-comparison/previews/ocean-scenes.js`. Your entries use the same shape as the DEPTH entries.

## Your 12 scenarios

Every entry of `data/ocean-selection.json` `depths.DEPTH` (id, name, year, family, victimAction, sources). Research each real attack briefly (sources in the file; web search allowed) to get the real victim role, organisation type, OS and era right.

## Write only

- `desktop-comparison/previews/ocean-scenarios/DEPTH.js` (contract §2 format, one entry per id)
- `data/desktop-profiles/<id>.json` for your 12 ids
- optional avatars `data/desktop-profiles/avatars/<id>.svg` (simple fictional pixel/initial avatars; no photos of real people)
- `tests/scenarios-DEPTH.test.mjs`

## Per scenario

- `family`: anchors keep their selection family. Free (null) ones get the best-fitting of the 6 (deception, intrusion, network-abuse, trusted-source, theft-surveillance, extortion-destruction); it picks the creature.
- `os`: the OS the real victim most plausibly used (macOS for MacDefender/KeRanger, Windows for Mydoom/Blaster, …).
- Era: an old scenario still runs on these modern desktops, but the profile picks era-flavoured apps, wallpaper (same-origin images that exist under `desktop-comparison/previews/win11-final/img` or the macos-final assets; verify the path exists and is served), and seeded mail/files/browser tabs/chats/notes with era-plausible fictional content and dates.
- Fictional victim (name, short, `.example` email, avatar) matching the real victim's role and organisation type (e.g. 2004 small-office clerk; 2016 campaign chairman → fictional campaign staffer; AP 2013 → fictional newsroom social-media editor). Never real people or real brands: invent organisations and products. The real attack name/year appear only in `attackTitle`/`year` and the debrief "inspired by" note.
- `card {victim, software, firstAction, next}`, `focusApps` (apps on the attack path, e.g. `['mail']` or `['browser','mail']`), `attackKind` from contract §4 matching what the real attack did.
- The lure must be reachable through the gating table in both shells (mail/browser/files/mfa/updates highlights). Seeded data must not contradict the scene. Debrief `fell`/`safe` text names the safe step at each stage.
- No password fields, no typed input, no real URLs, `.example`/`.invalid` domains only, no exploit code or real malware strings.

## Tests (`tests/scenarios-DEPTH.test.mjs`, node:test)

Load `ocean-scenes.js` + your file the way `tests/ocean-scenes.test.mjs` loads scenes. Engine-core is concurrently adding the loader that turns `OceanScenarioData` into scenes; if it is not ready, test your data shape directly, and via the loader once it exists. Check: all 12 ids present; required fields; attackKind in the list; focusApps canonical; each profile merged onto `data/desktop-world-seed.json` validates with `ui/desktop/world-model.js` (see how `backend/desktop-world-source.mjs` merges); only `.example`/`.invalid` domains.

Run `node --test tests/scenarios-DEPTH.test.mjs` and `node --test tests/*.test.mjs`. If you need an engine change, write `docs/desktop-parity/requests/content-DEPTH-to-engine-core.md` and continue. Another session edits shells/world-model concurrently; do not touch files you do not own.

Final report: the 12 ids with victim, os, family, attackKind; test results; open issues.
