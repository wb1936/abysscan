# e2e → fx: badge for a `simulated`-mode sandbox run

Status: open, informational. Nothing blocks the e2e suite.

The brief asked the e2e to assert the "verified by sandbox" badge while the controller runs in `simulated` mode. `ocean-fx.js` `badgeLabel()` returns `verified by sandbox (docker|vultr)` only when `sandbox.mode` is `docker` or `vultr`. A `simulated` controller run shows `simulated`, the same text the scripted fallback shows.

What the e2e asserts instead (`tools/e2e/all-scenes-e2e.mjs --scenarios`):

- `simulated` (default, no Docker): the overlay shows the `simulated` badge **and** at least one real sandbox event label, which proves the animation followed the controller events rather than the scripted fallback.
- `E2E_SANDBOX=docker`: the overlay shows `verified by sandbox (docker)` and never `simulated`. Not run in the current pass: Docker is stopped to save memory.

Suggestion, only if you want the two cases to be distinguishable on screen: make the simulated-with-events badge read `simulated sandbox` (or similar) and keep `simulated` for the scripted fallback. The e2e matches the text `simulated` as a substring today, so either wording passes.
