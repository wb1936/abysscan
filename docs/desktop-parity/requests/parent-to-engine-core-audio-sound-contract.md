# parent → engine-core: deduplicate world-change OS sounds

Status: **Open.** A local, offline AudioContext-stub probe found two sound producers for one fresh-mail banner. `setWorld()` calls `worldSounds()` in `ui/desktop/desktop.js`; that parent function plays an OS-specific mail/notification cue and gates game cues at `effects=none`. The visible shell separately plays its own banner sound.

Observed after one quest-start banner, with audio events cleared after sign-in:

- Windows: parent `mail` tones 784/1174.7 Hz plus shell `chime` tones 880/1318.5 Hz.
- macOS: parent and shell each emit the same `mail` tones 1568/2093 Hz through separate AudioContexts.

The same stub test confirmed the effects gate on the directory-task update: `none` retained the OS mail cue and emitted no game task cue; `low` and `high` both emitted the task triad. Current `UI.sound` receives only OS volume/mute, so low/high use the same game-tone envelope/gain; the high-specific differences are visual. The user's brief calls for low to be light and high to be stronger. Please add a modest low/high gain distinction for game-only cues (leave OS cues and system volume unchanged), or document why no sound-intensity difference is intended.

Please keep one authoritative OS-sound path for parent-managed sessions and add a focused AudioContext-stub regression (prefer an engine-core-owned test). Required contracts: exactly one OS cue for each fresh banner and file-to-bin action; dialogs still get one OS cue; `effects=none` suppresses game cues but keeps OS cues; low/high allow game cues and high is perceptibly stronger than low; sound selection follows the visible OS; unchanged patches and hidden-shell events do not replay audio. Preserve standalone-shell audio and native-only actions such as Windows Empty Trash, which the parent diff does not detect. Related shell-owned source changes are requested separately from engine-win and engine-mac. The probe was synthetic; no physical speaker output was measured.