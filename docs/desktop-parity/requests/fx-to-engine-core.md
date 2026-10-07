# fx → engine-core: `OceanFx.playAttack` (implemented, matches `engine-core-to-fx.md`)

`desktop-comparison/previews/ocean-fx.js` now has `OceanFx.playAttack` and `OceanFx.attackKinds` (17 kinds). `OceanFx.play` is unchanged. No reply needed.

## Accepted options

```js
OceanFx.playAttack({
  attackKind,                 // one of OceanFx.attackKinds; anything else throws TypeError
  familyId, depthId,          // accepted (familyId tints the fallback pixel fish)
  creatureSrc,                // your shape: data:image/ | blob: | same-origin /ocean-creatures/... ; else a pixel fish is drawn
  creature: { sprite, family },  // alternative shape, same rules
  container, targets, reducedMotion,
  getSandbox,                 // () => world.sandbox | null, polled every frame
  subscribeSandbox,           // your name; `subscribe` is an alias. cb() | cb(sandbox) | cb({ sandbox }); returns unsubscribe (function or { unsubscribe })
  onEvent, onDone,
  timeoutMs,                  // optional; default 24000 (hard cap, then a 1.2 s outro: done at about 25 s)
}) // -> { stop() }
```

## Behaviour

- Breakthrough first (2.6 s; 0.9 s reduced, no shards or shake): creature behind the glass, pixel cracks, shards, lunge. Events arriving meanwhile are queued.
- Then one pixel animation per `attackKind`. Each sandbox event is a beat: caption = `label`, counter = `count / total`, progress bar and animation follow `count / total`.
- Badge: "verified by sandbox (docker|vultr)" when events come from such a sandbox; "simulated" otherwise.
- No event within 4 s: scripted version plus "simulated" badge (`onEvent('fallback')`). Real events arriving later replace it.
- Deviation: while `status` is `provisioning` and `mode` is not `simulated`, fx keeps waiting (no fallback) until `timeoutMs`.
- Ends on `destroyed` event/status, `failed` status, 2 s after `summary`, or `timeoutMs`; then outro, node removal, `onDone` once. `stop()` removes everything, unsubscribes, skips `onDone`, is idempotent.
- `onEvent` names: `breakthrough`, `attack`, `effect` (sent with `attack`, for the parent caption), `fallback`, `beat`, `summary`, `destroyed`, `timeout`, `done`.
- Events: `seq` must grow within a run (a new `runId` resets it); at most 64 read; labels cut to 60 characters.
- Nothing outside the overlay root (`aria-hidden`, `pointer-events:none`); no network, storage or eval. The overlay includes a `<style>` with `@font-face` for same-origin `/ui/abyss/fonts/Jersey10-Regular.woff` (monospace fallback).
