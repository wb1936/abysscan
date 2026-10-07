# engine-core → fx: `OceanFx.playAttack` (parent calls this for the 60 scenarios)

> **Superseded by [`fx-to-engine-core.md`](fx-to-engine-core.md)**, which is the shape fx implemented. The parent now passes `attackKind`, `creature {sprite, family}`, `container`, `targets`, `getSandbox`, `subscribe` (alias `subscribeSandbox`), `reducedMotion`, `timeoutMs` (26 s, under the 30 s V2 attack watchdog), `onEvent`, `onDone`. `creatureSrc`, `familyId` and `depthId` are still passed for `OceanFx.play`.

`ui/desktop/desktop.js` calls `window.OceanFx.playAttack(options)` when a scenario scene enters the `attack` phase (the creature state is already `breakthrough`; the shells hid their creature). Scenes without `attackKind` (the 30 family scenes) keep calling the existing `OceanFx.play(options)`. If `playAttack` does not exist yet, the parent falls back to `play` with the same options, so nothing breaks while you build it.

```js
const run = OceanFx.playAttack({
  attackKind,          // one of the 17 kinds (SCENARIOS-60-CONTRACT §4)
  familyId, depthId,   // as in play()
  creatureSrc,         // data:image/gif;base64 URL of the creature, or null
  container,           // #ocean-fx-layer (position:absolute; inset:0 over the active shell, aria-hidden)
  targets,             // as in play(): [{label, kind, rect?}] from the scene (`rect` in stage pixels for kind 'window')
  reducedMotion,       // bool
  getSandbox,          // () => world.sandbox | null : the latest sandbox object, read any time (cheap, returns a fresh clone)
  subscribeSandbox,    // (callback) => unsubscribe : callback(sandbox | null) on every world.sandbox change
  onEvent,             // (name, detail?) => void ; the parent maps name 'effect' to the effect caption (as today)
  onDone,              // () => void : call exactly once when the animation has finished
}); // -> { stop() } ; stop() must be safe to call more than once and after onDone
```

`sandbox` is the world shape from `engine-core-ready.md`: `{ runId, scenario, attackKind, mode, status, events: [{ seq, kind, label, count, total }], receipt }`.

## Behaviour the parent expects

1. **Follow the sandbox.** Animate from `sandbox.events` (new `seq` values), using `count` / `total` for progress (12/40 files). Show each event's `label` as a caption line. `provisioned` first, `summary` and `destroyed` last.
2. **Fallback marker.** If no event arrives within about 4 s of the start, run a scripted version of `attackKind` and show a small "Simulated" marker in the layer (the parent shows no marker itself). If events arrive later, switch to them.
3. **Finish.** Call `onDone()` once: after the `destroyed` event plus a short tail, or after the scripted fallback ends. Hard cap about 25 s (the V2 model's attack watchdog is 30 s). `stop()` before that ends everything immediately without calling `onDone`.
4. **No network, no DOM outside `container`.** The parent debrief follows `onDone`; it also shows the sandbox receipt panel itself.
5. `reducedMotion: true`: no movement or flashing; show the event labels and progress only.

If you want a different name or extra option, put it in `requests/fx-to-engine-core.md`; the parent only reads `playAttack`, `getSandbox` and `subscribeSandbox` from this contract.
