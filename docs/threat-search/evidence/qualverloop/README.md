# QualVerLoop artifacts

These are the actual image/video artifacts inspected for the threat-search UX loops. Videos are browser-test recordings; all API/inference routes were mocked and outside requests blocked. The initial scores below are retrospective ratings of the first saved captures. No initial mobile capture was retained.

## Initial → final ratings

| Target | First score | Final score | Relevant final dimensions | Evidence |
|---|---:|---:|---|---|
| Desktop pending-Create image | 7.7/10 | 8.5/10 | Composition 8.6, legibility 9.0, fit 8.8 | [Initial](stale-interactions/initial-pending-create-desktop.png), [final](stale-interactions/final-pending-create-desktop.png) |
| Mobile pending-Create image | Not captured | 8.4/10 | Composition 8.2, legibility 8.3, fit/no overflow 8.7 | [Final, 390×844](stale-interactions/final-pending-create-mobile.png) |
| Focused 9 s interaction video | 7.6/10 | 8.1/10 | Continuity 8.3, pacing 7.9, capture quality 8.4 | [Initial](stale-interactions/initial-focused-video.webm), [final](stale-interactions/final-focused-video.webm) |
| Full exact-port E2E video | Not captured | 8.2/10 | Continuity 8.6, pacing 7.9, legibility 8.5, technical quality 8.6 | [Original 126 s recording](stale-interactions/exact-port-full-e2e.webm); [repo-relative 19/19 replay](stale-interactions/replay-run-sanitized/page@577afb71604641f9a07ed9e808d08fc7.webm) |

First-pass dimension ratings: desktop composition 8.1, legibility 8.8, capture readiness 6.5; focused-video continuity 7.7, pacing 7.0, capture quality 6.5. The first desktop screenshot caught the backdrop at “Lighting the Abyss 78%”; the first focused video began with a white pre-paint frame and remained on the loader before showing the latest query. Those lower first scores reflect incomplete capture timing, not an observed page error. The final modal keeps the warning, source link, and Close action legible. The mobile dialog fits its viewport with no horizontal overflow.

The product improvements were principally behavioral/accessibility changes, not a visual restyle: synchronous stale-interaction ownership; correct distinction between pre-Create cancellation and closing after dispatch; an `aria-live="polite"` status region; and abort-aware show startup. The same-evaluation Create-dismiss race cannot be established from pixels, so Playwright assertions verify it.

## Additional review captures

- [Earlier unavailable-simulation UX image](earlier-ux/unavailable-card.png) and [mocked browser recording](earlier-ux/unavailable-card-e2e.webm).
- [Bounded-polling confirmation](bounded-polling/confirm.png), [show in progress](bounded-polling/show.png), [ready state](bounded-polling/show-ready.png), [desktop debrief](bounded-polling/desktop-debrief.png), and [full 116 s mocked recording](bounded-polling/e2e-poll-recovery.webm).
- The exact-port flow's menu, confirmation, ready state, and desktop debrief are also retained as [frames](stale-interactions/).

Remaining media limitations: E2E clips have no audio track by design and the full-flow recording has wait-heavy intervals, though status copy remains visible. No manual screen-reader session was recorded; the status semantics are asserted in tests.
