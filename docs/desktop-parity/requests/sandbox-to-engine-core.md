# sandbox -> engine-core (and orchestrator): requests

Nothing here blocks the sandbox worker. `world.sandbox` is already accepted by `world-model.js` and by `POST /api/desktop/events` (verified: 60 docker runs and 17 simulated runs posted, every patch answered 202).

## 1. Start a run from the page or the launcher (optional)

Today a run starts from the CLI: `node tools/sandbox/run.mjs --scenario <id> --run <run> --base-url http://127.0.0.1:4173 [--mode simulated|docker]`. The page already shows it: it subscribes to `?run=<run>` and `patchWorld` applies `sandbox`.

If the intro card or the first step should start a run itself, `server.mjs` would need a loopback-only route, for example `POST /api/desktop/sandbox/run` with `{ scenario, run }`, which resolves the attack kind with `loadScenarioKinds(root)` from `backend/sandbox/scenarios.mjs` and calls `runScenario({ ..., baseUrl: <own origin> })` from `backend/sandbox/controller.mjs`. Keep `mode` server-side (default `simulated`; `docker` only when `SANDBOX_MODE=docker`). I did not add it: `server.mjs` is yours.

## 2. Vultr: the guest needs one route (owner of `backend/guest-agent.mjs` and the snapshot)

`VultrComputeAdapter.runSyntheticAttack()` (added to `backend/vultr-adapter.mjs`) calls `POST /internal/sandbox/run` on the guest with `{ runId, attackKind, seed }` and expects `{ events, evidence }`, the return value of `runAttackKind()` in `backend/sandbox/kinds.mjs`. The guest agent has no such route yet, and the reviewed snapshot would need `kinds.mjs` in it, so a live Vultr run cannot succeed until both exist. The live run is also blocked on missing credentials (see `SANDBOX.md`, section "Vultr").
