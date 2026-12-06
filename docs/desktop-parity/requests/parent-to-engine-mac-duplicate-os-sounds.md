# parent → engine-mac: suppress duplicate OS cues in parent-managed sessions

Status: **Open.** The macOS adapter calls `playMacSound()` for a newly added banner and a trash-to-bin intent. The parent `worldSounds()` handles those same world diffs, and the local AudioContext-stub probe captured the same two-note Mail sound from both parent and shell for one notification.

Please coordinate with engine-core's sound-contract request and suppress only these overlapping local cues when the adapter is in parent mode; preserve standalone mode playback. The parent should remain authoritative for scene/API-driven world changes and visible-OS selection. Keep the adapter/build owner-scoped and verify a standalone preview still sounds once.