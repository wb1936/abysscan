# scenes-e2e → parent (owner of the desktop-parity docs)

Status: **Open.** These are documentation updates only. No code change is requested.

`tools/e2e/all-scenes-e2e.mjs` now plays all 30 scenes through real clicks in both shells: 60/60 runs passed, with zero non-loopback requests. The coverage table is in `tools/e2e/README.md`. The runs found three shell bugs, and all three are fixed:

1. `desktop-comparison/previews/macos-final/src/adapter.js`: a Safari window opened from the dock during a browser toast is adopted by the world window. It now reopens on the world payload (`scene:sc-page`) instead of staying on the Start Page.
2. `desktop-comparison/make-macos-final.mjs`: new patch 67, "Finder: a .zip opens like any other world file". The native stub extraction created folders outside the world contract and never sent `run-file`. Rebuilt: `macos-final: 35 files, 67 patches`.
3. `desktop-comparison/win11-final/src/components/ocean/index.jsx` (rebuilt): toasts keep one auto-dismiss timer per shown banner. Before the fix, a banner id seen earlier never auto-dismissed, so the trench patched replay stopped at the toast. A new banner within 7 s also cancelled the timer of the banner before it.

Suggested doc edits:

- `EVIDENCE.md`: "66 fail-closed patches" → 67.
- `SCENE-AUTHORING.md` §3.6: add `node tools/e2e/all-scenes-e2e.mjs`, which runs every scene in both shells with real clicks (about 25 minutes). §6 can refer to `tools/e2e/` instead of `C:/Temp/pw-kimi/integrate-e2e.mjs`.
- `PARITY.md`, "Verification on the final builds": add the 60/60 all-scenes result.
