# macOS quest cues for archive attachments

Status: the shared overlay fix is in `ui/desktop/program-ui.js`; the Windows source copy has the archive-folder change but needs the latest shared file. The current macOS preview still filters to files only, so it does not yet contain the fix. `standalone.mjs 4343` now passes 22/22 with 5.7 GB free, but that check does not exercise quest archive cues. Agent Tesla and CryptoLocker pass on the existing Windows preview. Rebuilds remain with their current owners.

## Reproduction

Run `node tools/e2e/quest-play-e2e.mjs agent-tesla macos` or `cryptolocker macos` with `QUEST_TRACE=1`. The isolated E2E now checks that the ZIP cue step includes the archive key, the visible Mail attachment button has that `data-ocean-key` and `.ocean-cue`, and the nested executable is not visible or cued before opening the archive. In the current preview, the ZIP attachment is visible by its exact filename but gets no file cue or flag target; the guide advances past the step.

## Cause

The quest overlay's `candidateKeys()` included only nodes with `kind === 'file'`. Scene archives are represented as `kind === 'folder'`, even when attached to mail. The Mac adapter can locate the attachment and Finder node by the same `file:<node-id>` key, but `stamp()` never calls its locator for folder nodes.

## Fix and check

The shared overlay now includes non-trashed file and folder nodes under the existing `file:<node-id>` key, and enlarges the low/high network mark. This preserves the key contract and gives the visible ZIP a cue before the inner file. `tests/quest-overlay.test.mjs` covers the folder-key and network-size rules. The macOS preview still needs its owner's rebuild; the Windows source copy needs a full sync and rebuild. Then rerun both archive quests on both OSes and perform the requested image/video review.

Separate related UX follow-up: the shared overlay also enlarges the network mark at low/high effects (18/20 px). The low-level icon had been called out as too easy to miss; none remains the real-OS baseline.
