# Windows shell build: archive-folder quest cues

Status: `ui/desktop/program-ui.js` now includes non-trashed folder nodes and the low/high network-mark sizing. The Windows source copy has the folder-key change but needs a full resync for the new sizing; its built preview has not been rebuilt. `engine-win` owns that source subtree and preview output; rebuild and verify when its owner has a safe window.

## Cause and fix

Quest scenes model ZIP archives as `kind: 'folder'` nodes, while their contents are separate file nodes. The shared overlay previously stamped only `kind: 'file'` nodes. Candidate keys now include both kinds, preserving the existing `file:` key contract; the Windows locator already supports both.

## Evidence

- `node --test tests/quest-overlay.test.mjs` — pass.
- `node desktop-comparison/win11-final/src/ocean/sync-world-model.mjs --check` — passed before the later network-mark CSS addition; current Win source needs a full sync from shared UI.
- `quest-play-e2e.mjs agent-tesla windows` and `cryptolocker windows` — pass on the currently built preview.
- `node tools/e2e/desktops-e2e.mjs` — 105/105 on the currently built previews; this is broad regression evidence, not proof the source copy has been rebuilt.

The Windows copy and both shell previews still need to be synchronized/rebuilt from the latest shared file. After the owners' builds, rerun the two archive quests on both OSes, the shell verification suites, and the requested image/video review.
