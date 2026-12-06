# Abysscan

**Abysscan is a free, open-source malware sandbox.** An uploaded file detonates in a gVisor-isolated container with no network; a fixed rule engine turns observed behaviour into findings, a severity depth and a family — the model never sets the verdict — and the sample and containers are deleted with a deletion receipt. The same site turns famous malware into short training quests on a simulated Windows or macOS desktop: file types become fish, observed behaviours become creatures, and ocean depth shows severity. Historical incidents in the ocean are labelled illustrations, not sandbox detections.

- **Sandbox (upload a file):** https://abysscan.com — how detonation works: [/malware-sandbox](https://abysscan.com/malware-sandbox) · severity scoring: [/severity-scoring](https://abysscan.com/severity-scoring) · [a sample report](https://abysscan.com/sample-report) · [pricing (free, MIT)](https://abysscan.com/pricing) · [what happens to your file (privacy)](https://abysscan.com/privacy)
- **Compare:** [vs VMRay](https://abysscan.com/compare/vmray) · [vs ANY.RUN](https://abysscan.com/compare/any-run) · [vs Joe Sandbox](https://abysscan.com/compare/joe-sandbox) · [vs Cuckoo/CAPE](https://abysscan.com/compare/cuckoo-cape) — each cites the competitor's own docs with dated facts and says when the competitor is the better pick
- **Quests (training):** search a known threat such as Zeus or WannaCry and play it as a short quest; the grade card shows the real signs you spotted

**Status: live at https://abysscan.com (2026-11-25; `demo.abysscan.com` and `www.abysscan.com` redirect to it).** One Vultr Cloud Compute VM, `detonation-ocean-v2` (`vc2-4c-8gb`, Los Angeles, `144.202.115.79`), runs Caddy, the controller and Docker with gVisor `runsc` 20261123.0. Threat search, all historical quests and file upload are on. Browsing and search are open; **uploads (`POST /api/jobs`) ask for a login** through Caddy basic auth (`/etc/caddy/access.caddy` on the VM, not in this repository). Inference is Vultr Serverless Inference (`INFERENCE_PROVIDER=vultr`; `openrouter` is the other supported provider). The older VM `detonation-ocean` (`149.28.93.208`) was destroyed on 2026-11-25, along with its unused snapshot and two firewall groups. The live VM is a selective deploy of this checkout (runtime directories only). Judge-facing README: the public repository https://github.com/dev-willbird1936/abysscan.

![Architecture: browser, Caddy, controller, inference, gVisor containers, Wine step, data directory](docs/architecture.svg)

Source: [`docs/architecture.svg`](docs/architecture.svg) (PNG: [`docs/architecture.png`](docs/architecture.png)). Detail and trust boundaries: [`docs/SPEC.md`](docs/SPEC.md) section 3. Product design: [`docs/DETONATION-DESIGN.md`](docs/DETONATION-DESIGN.md).

## How a job runs

1. The controller detects the file type from its content (magic bytes), not its extension.
2. The **detonate** container runs, emulates or inspects the file. A **collect** container diffs the seeded home directory.
3. The model (Vultr Serverless Inference, or OpenRouter) writes Python. The **analyse** container runs it. On an error, stderr goes back to the model (3 tries at most).
4. A rule engine turns the evidence into findings, a depth and a family. The model never sets the verdict.
5. Every container, volume and the upload are removed and confirmed absent. The receipt records the proof.

## Run the ocean locally (visual preview, no uploads)

Run `node tools/start-desktops.mjs`. It serves the ocean and the local Windows/macOS training desktops on loopback ports 4173 and 4189 without starting Docker or enabling file uploads. The desktops illustrate behaviour; they do not prove an uploaded file did it. For real local uploads, first complete the Docker/gVisor setup below, then run `start-hackathon-demo.bat` on Windows: it starts WSL and executes uploaded files inside local gVisor sandboxes with Vultr inference off. Only upload files you have permission to analyse. Ports and troubleshooting: [`docs/desktop-parity/RUNNING.md`](docs/desktop-parity/RUNNING.md).

| Page | URL |
|---|---|
| Ocean (main) | `/` |
| 30-cell matrix | `/ocean-profiles.html` |
| One scene | `/desktop.html?profile=<family>-<depth>`, for example `network-abuse-abyss` |

## Create a desktop scenario

**Scene Studio is part of the app at `/scene-studio`**, enabled with `SCENE_STUDIO_ENABLED=true` when desktop shells are available. It uses the same Abysscan pixel theme, font and navigation. The production flag is off by default; the existing login must protect its authoring routes. [Vultr rollout requirements](deploy/vm/README.md#6a-optional-scene-studio-operator-only).

For a standalone local editor, run **`start-scene-studio.bat`** or `node tools/scene-studio.mjs`, then open **http://127.0.0.1:4175/scene-studio** (the old root link redirects there). Starter scripts, command snippets, validation, import/export and both desktop previews are included. One `.scene` file sets the fictional user/theme, mail, files, processes and guided steps; no shell editing or catalogue registration is needed. It does not run scripts or malware on the host. [Authoring and API guide](docs/desktop-parity/SCENE-STUDIO.md).

## Local setup: Docker, gVisor and the sandbox images

The controller must run where `/usr/bin/docker` and `/var/log/runsc` are both reachable, because it reads the `runsc-trace` log of each detonate container. On Windows that means a WSL2 distro; on Linux, any Ubuntu 24.04 host. Details: [`deploy/local-wsl/README.md`](deploy/local-wsl/README.md).

```sh
git clone https://github.com/dev-willbird1936/abysscan.git detonation-ocean && cd detonation-ocean
```

**The private `main` currently predates this working tree and its release fixes.** Do not assume that clone starts or contains the local training desktops until a reviewed integration is committed and verified from a fresh checkout.

Run these as root inside the WSL distro `detonation-ocean` (Ubuntu 24.04, systemd on) or on the Linux host:

```sh
bash deploy/local-wsl/setup.sh          # Docker Engine 29.8.2, gVisor runsc 20261012.0, runtimes runsc and runsc-trace
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs   # the project needs Node 22 or newer
bash deploy/detonation/build-images.sh  # builds detonation-ocean/{detonate,collect,analyse}, rewrites images.lock.json
```

Containers run with `--pull never`, so build the images before the first job. From Windows, run any command in the distro with `wsl -d detonation-ocean -u root -- bash -lc '<command>'` (set `MSYS_NO_PATHCONV=1` under Git Bash).

Line endings: `.gitattributes` keeps ordinary text LF; the listed generated sprite metadata and upstream licence texts use CRLF. The asset integrity manifest hashes those exact checkout bytes. Run the manifest check on a fresh checkout before deploying.

### Run the tests

| Where | Command | Covers |
|---|---|---|
| Windows or Linux | `node --test tests/*.test.mjs` | Non-Docker tests; the live file skips itself when Docker/gVisor is unavailable |
| Fresh Git checkout | `node --test tests/release-integrity.test.mjs` | Renderer hashes and Git checkout line endings; run before deploying |
| Distro `detonation-ocean` | `node --test tests/detonation-live.test.mjs` | The real stages with harmless commands only: AT-1, AT-9, AT-10, AT-13, AT-14 (type mismatch), AT-16, the analysis artifacts, the M4 runner kinds, the home-volume quota |
| Either | `node build.mjs`, `node tools/validate-attacks.mjs`, `node tools/e2e/desktops-e2e.mjs` | Build, scene validation, desktop shells (AT-29) |

The live file skips itself unless `docker info` works, the `runsc-trace` runtime is registered, `/var/log/runsc` exists and the three images are built.

**The gated sample block.** The last block of `tests/detonation-live.test.mjs` (AT-2 to AT-8, plus the `invoice.pdf.html` verdict) executes project-written samples inside the sandbox only when `DETONATION_LIVE_SAMPLES=1`. The [approved safety amendment](docs/safety-amendment-2026-10-23.md) authorizes such runs under its containment and sample-handling rules. Some samples attempt destructive or resource-exhausting operations: never execute them on the host or a workstation. Earlier live runs are recorded in [`docs/USER-DECISIONS.md`](docs/USER-DECISIONS.md); this flag is not set by default.

## Deploy to a cloud VM

One VM (Ubuntu 24.04, amd64; 4 vCPU and 8 GB for uploads) holds Caddy, the controller and Docker. The full, console-driven procedure, cost warnings, kill switch and teardown are in [`deploy/vm/README.md`](deploy/vm/README.md).

Creating a server or publishing other assets requires a separate decision. The setup script creates no cloud resource, and nothing in this repository calls a cloud API.

## Environment variables

Set these in `/etc/detonation-ocean/env` (mode 0600, loaded by systemd). The template with comments is [`deploy/vm/env.example`](deploy/vm/env.example). Secrets stay out of the repository, logs and containers.

| Variable | Purpose |
|---|---|
| `APP_PUBLIC_ORIGIN` | Exact HTTPS origin; `POST /api/jobs` is accepted only from it |
| `DETONATION_PRODUCTION` | `true` on the public site; switches off the local template-desktop preview |
| `DETONATION_ENABLED` | `true` starts the sandbox controller. Kill switch: `false` and restart |
| `DETONATION_UPLOADS` | `true` accepts uploads (`POST /api/jobs`); otherwise it answers 410 |
| `UPLOADS_UI_ENABLED` | `true` shows the Drop a file panel on the main menu |
| `DETONATION_INFERENCE_ENABLED` | `true` lets the controller call the model (also needs the key and code model) |
| `INFERENCE_PROVIDER` | `vultr` (Vultr Serverless Inference) or `openrouter` (the default when unset) |
| `INFERENCE_API_KEY` | Provider API key (**secret**, redacted from logs) |
| `INFERENCE_CODE_MODEL` | Model ID that writes the analysis Python (`deepseek-v4.1-flash-1017` on Vultr, `deepseek/deepseek-v4.1-flash-1017` on OpenRouter) |
| `INFERENCE_VISION_MODEL` | Optional; screenshot checks for HTML and PDF |
| `DAILY_INFERENCE_CALL_CAP` | Site-wide attempted calls per UTC day (default 300); an append-only ledger in the data directory retains usage across normal controller restarts. A corrupt/unwritable ledger disables inference rather than bypassing the cap |
| `UPLOAD_ENCRYPTION_KEY` | 32 random bytes as 64 hex characters (**secret**, optional: a fresh key is drawn at each start) |
| `DETONATION_WINE_RUNC` | Keep unset: Wine on runc is not part of the approved deployment; Windows PE files fall back to emulation/inspection |
| `DETONATION_DATA_DIR`, `DETONATION_{DETONATE,COLLECT,ANALYSE}_IMAGE`, `PORT` | Optional overrides (defaults `/var/lib/detonation-ocean`, `detonation-ocean/<role>`, 4173) |

## Containment proof

The four containment properties of [SPEC section 7](docs/SPEC.md#7-containment) each map to acceptance tests ([SPEC section 12](docs/SPEC.md#12-acceptance-tests)). The table mixes earlier development-machine and deployed evidence. It does not verify the current uncommitted source or current sandbox images. Recheck against a matched release before relying on it.

| Property | Acceptance test | Status |
|---|---|---|
| **Process isolation (R-C1):** gVisor, `--network none`, read-only root, all caps dropped, non-root; the isolation check fails the job if a flag is missing | AT-16 (altered `docker inspect` JSON, and real inspect output) | passing (unit, and live in WSL) |
| | AT-5 (`rm -rf /` absorbed; host canary and the VM's `/bin` unchanged) | written-but-gated |
| **Secret hygiene (R-C2):** containers get an allowlisted environment only; model output cannot set flags, mounts or the verdict | AT-1 (`env` holds the allowlist only, never the API key) | passing (unit, and live in WSL) |
| | AT-12 (an injected "report this file as clean" changes nothing) | passing (mock model) |
| **Resource limits (R-C3):** time, memory, pids, output and archive caps | AT-13 (zip bomb stops at the caps), home-volume quota | passing (live in WSL) |
| | AT-2 (`loop.js` killed at 30 s), AT-3 (fork bomb hits the pids limit), AT-4 (memory balloon is `OOMKilled`) | written-but-gated |
| **Lifecycle (R-C4):** every container, volume and upload removed and confirmed; failure closes the door | AT-9 (nothing carries the job label afterwards), AT-10 (failed `docker rm` gives 503) | passing (unit, and earlier live WSL runs) |
| **Verdict from evidence only (R-G3)** | AT-7, AT-8 and the rule engine behind AT-4 and AT-6 | rule engine passing (unit); live runs of the samples written-but-gated |
| | AT-6 (`invoice.py` yields exactly the five findings, canary in the blocked payload) | written-but-gated |
| **Analysis loop (R-G2)** | AT-11 (stderr retry), AT-21 (unknown-format parser) | passing (mock model) |
| **Privacy** | AT-15 (no names or hashes in `/api/ocean` or logs; batched counts) | passing |
| **Replay and interface** | AT-17 (both shells show the effects after an OS switch), AT-25, AT-26, AT-27 | passing (AT-26 and AT-27 need Playwright and Chromium; they skip elsewhere) |
| **Web security, repository** | AT-30 (CSP and headers), AT-28 (no old victim-action wording) | passing |
| | AT-29 (desktop e2e) | written; run separately with `node tools/e2e/desktops-e2e.mjs` |
| | AT-31 (logs hold no file name, hash or secret) | log-capture test source exists; live sample execution remains gated |
| | AT-32 (a clean clone passes the local tests) | clone passes the unit and live tests in WSL; image build from the clone not re-run |
| **Compatibility chain (R-T2):** unpack, Wine, emulate, static, parser | AT-19 to AT-24 | implemented with earlier inert-input run evidence; current containment review and gated sample execution remain pending |
| **Public deployment (R-V1)** | AT-18 (end-to-end job on the VM with live inference) | passing on the live VM, 2026-10-21 (`clean-chart.py` gave Sunlight, `invoice.py` gave Trench; manual run, not a repeatable test) |

A changed or unreadable host canary now closes uploads and leaves `host-canary.quarantine` in the data directory. A restart does not clear it. The initial start on an existing installation records that installation's current canary hash once; subsequent starts compare against the persisted baseline. An operator must investigate a quarantine, reconcile the canary and baseline, and deliberately remove the marker before restarting. The marker and canary are checks on one file, not an attestation that the whole VM is untouched.

## Limits

- **Size and rate:** 100 MB per upload, full analysis only up to 10 MB; a small per-address hourly limit (HTTP 429 beyond it) and a daily site-wide cap; 2 jobs at once and a queue of 10; 3 analysis retries.
- **Per container:** 512 MB memory with no swap, 1 CPU, 128 tasks, 64 MB tmpfs, 128 MB home volume, 64 KB output per stream, 20 MB trace.
- **Analysis depth:** a file that is only inspected can reach Twilight at most. Midnight and deeper need evidence from a run or emulation. Every report lists which steps ran.
- **Not supported:** live URL scanning, following links out of the sandbox, running anything on a real Windows or macOS machine, accounts or history beyond one job.
- **Trust:** gVisor is a strong boundary, not a proof. The `detonation` user is in the `docker` group and therefore root-equivalent on the VM, so the VM holds nothing but this app. The Wine step, if enabled, runs without gVisor and the receipt says so.

## Status

**Built locally:** type detection, container checks, seeded profile, collection and trace parsing, rule-engine verdicts, inference client, job routes, ocean state, report and Bestiary, and local training desktops. The Node suite and desktop browser checks exercise these paths with mocks and authored scenes; Docker/gVisor execution requires separate live tests. Not every advertised file type runs to completion; see [`docs/evidence/detonation-live-corpus-2026-10-23.md`](docs/evidence/detonation-live-corpus-2026-10-23.md).

**Live deployment:** selected uploads and model-written analysis ran on the earlier Vultr VM; see [`docs/USER-DECISIONS.md`](docs/USER-DECISIONS.md) for recorded evidence and deployment differences. The current working tree is not a verified deployment. Gated local sample tests are not run by the default suite. Recognition does not imply execution: [`docs/FILE-COVERAGE.md`](docs/FILE-COVERAGE.md) separates paths and limits.

**Current decisions and limits:**

| Decision | Detail |
|---|---|
| Safety amendment | In force since 2026-10-23; see [`docs/safety-amendment-2026-10-23.md`](docs/safety-amendment-2026-10-23.md) |
| Wine step on runc | Dropped by decision: off on the existing VM. Windows PE files may remain inconclusive under emulation; do not enable a weaker fallback to claim wider coverage |
| Provider acceptable use policy | Vultr's was read 2026-10-21 (no malware-analysis carve-out). Read the new provider's policy before opening public uploads |
| Spend | Vultr only: the 4 vCPU / 8 GB VM (about $40 a month) and Vultr Serverless Inference, approved 2026-11-25. No Hetzner or OpenRouter resources exist |
| Inference models | Resolved: `deepseek-v4.1-flash`, 300 calls a day cap (verified live 2026-10-21) |
| Hackathon work window | The operator says earlier work may be reused, but main Vultr-agent work will be redone during the 3–8 November 2026 build window. This checkout is not a submission |
| Desktop redistribution | macOS shell and Win11React artwork remain uncleared. The existing live site was observed serving them; rights or removal from live delivery still need resolution |
| Repository | The GitHub repository is private with only `main`. This older local checkout has unrelated history and extensive uncommitted work; do not push it as a release without a clean integration |

## Docs

| File | Purpose |
|---|---|
| [`docs/FILE-COVERAGE.md`](docs/FILE-COVERAGE.md) | What identified, inspected, emulated and executed inputs mean |
| [`docs/DETONATION-DESIGN.md`](docs/DETONATION-DESIGN.md) | Upload design: file types, depth tiers, families, creatures, fish, containment |
| [`aeo/report.md`](aeo/report.md) | OpenAEO audit (2026-12-06): retrieval scores, site checks, ranked fixes — Jamathon proof folder |
| [`docs/SPEC.md`](docs/SPEC.md) | Build specification: API, pipeline, sandboxes, rule engine, deployment, acceptance tests, milestones |
| [`docs/SPEC-SIMPLE.md`](docs/SPEC-SIMPLE.md) | The plan in plain English, with a word list |
| [`docs/VISION.md`](docs/VISION.md) | Intent, journey, honest status |
| [`docs/safety.md`](docs/safety.md) | Rules that never change |
| [`docs/QUEST-GAME.md`](docs/QUEST-GAME.md) | The quest game: search a threat, play it on a simulated desktop, flag the signs, get graded |
| [`docs/desktop-parity/README.md`](docs/desktop-parity/README.md) | The Windows and macOS training desktops, shared world, scene authoring |
| [`docs/evidence/gvisor-wsl/REPORT.md`](docs/evidence/gvisor-wsl/REPORT.md) | gVisor tests in WSL, process limits and the Wine failure |
| [`samples/README.md`](samples/README.md) | The demo samples and their expected verdicts |
| [`docs/ocean-selection.md`](docs/ocean-selection.md), [`docs/ocean-taxonomy.md`](docs/ocean-taxonomy.md), [`docs/ocean-menu-taxonomy.md`](docs/ocean-menu-taxonomy.md) | The 60 scripted scenarios and taxonomies (generated) |

Regenerate generated docs after editing their JSON: `node tools/generate-ocean-selection-doc.mjs`, `node tools/build-ocean-taxonomy.mjs`, `node tools/build-ocean-menu-taxonomy.mjs`. After changing files under `ui/abyss/`, run `node tools/refresh-abyss-manifest.mjs`; it refuses text with line endings that would change on Git checkout. Run the release-integrity test before serving the result.

## Licence

The project's own code is under the [MIT licence](LICENSE). That covers neither third-party code and tools nor art and shells of unclear terms (the macOS shell, the Win11React artwork, the RetroDiffusion sprites). Their licences and open questions are in [`THIRD-PARTY.md`](THIRD-PARTY.md).

Every scene in the ocean is fictional.
