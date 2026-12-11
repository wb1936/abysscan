# Abysscan

**Abysscan is a free, open-source (MIT) container-based malware detonation lab and interactive historical malware simulator.**

- **Live site:** https://abysscan.com (`demo.abysscan.com` and `www.abysscan.com` permanently redirect here)
- **Isolated malware sandbox:** https://abysscan.com/malware-sandbox — detonates uploaded files inside gVisor containers (`--network none`, read-only root, all capabilities dropped), scores severity across five depths from observed runtime evidence with a deterministic rule engine, and deletes the sample and containers with a deletion receipt.
- **Interactive historical malware simulations:** https://abysscan.com/malware-simulation — **60 deterministic training quests** on simulated Windows and macOS desktops (397 graded hard signs, 91 hygiene checks) where you watch a documented attack play out step by step; search any threat by name (such as Zeus or WannaCry) and flag the real OS signs.
- **Malware history reference & reproducible dataset:** https://abysscan.com/malware · [Empirical findings](https://abysscan.com/malware/findings) · [Raw JSON dataset (MIT)](https://abysscan.com/malware.json) — 50 sourced cyberattacks (1989–2025, 119 references), 7 category guides, 16 attack writeups.
- **Analysis guides & comparisons:** [Malware analysis tools](https://abysscan.com/malware-analysis-tools) · [Static vs dynamic analysis](https://abysscan.com/static-vs-dynamic-analysis) · [Compare vs VMRay, ANY.RUN, Joe Sandbox, Cuckoo/CAPE](https://abysscan.com/compare) · [Pricing (free, MIT)](https://abysscan.com/pricing) · [Privacy & deletion](https://abysscan.com/privacy) · [Terms](https://abysscan.com/terms)

| | |
|---|---|
| **Live site** | https://abysscan.com (browsing, threat search, and all 60 quests are public with no login; hosted file uploads require a free login) |
| **Demo video** | [`detonation-ocean-demo.mp4`, release v1.0-hackathon](https://github.com/wb1936/abysscan/releases/tag/v1.0-hackathon) (39 MB) |
| **Slides** | [`docs/demo-video/detonation-ocean-slides.pdf`](docs/demo-video/detonation-ocean-slides.pdf) |
| **Licence** | [MIT](LICENSE); third-party notices in [`THIRD-PARTY.md`](THIRD-PARTY.md) |

Originally built for the Vultr Agent Rush hackathon (track **Blast Radius Zero**) under the working name Detonation Ocean (and briefly nicknamed "[The Abyss](https://abysscan.com/compare/vmray#h-ir)" in early drafts); migrated on 2026-12-07 to Hetzner Cloud + OpenRouter under the single canonical brand **Abysscan**.

<p>
<img src="docs/images/search-result.png" alt="The live search for Zeus: Zeus (2007), In the ocean, with a Play it on Windows button" width="49%">
<img src="docs/images/quest-briefing.png" alt="Briefing before the Zeus quest: what happens, flag what looks wrong, you stay in control" width="49%">
</p>

## Did the attachment compromise the recipient's device?

In our [sample report](https://abysscan.com/sample-report#h-example), a test macro read a decoy password file. That read triggered the Midnight (Steals) verdict. The sandbox blocked a network request, and the report doesn't show that a password left the recipient's device.

Use the [incident response guide](https://abysscan.com/incident-response#h-read) to check whether the attachment ran on the recipient's device. The [severity rules](https://abysscan.com/severity-scoring) show which observations count toward each verdict.

## How it compares

Four questions people actually ask, answered the same way the site answers them. Every vendor fact below is taken from that
vendor's own documentation in December 2026, and the longer versions with dates live on [the comparison pages](https://abysscan.com/compare).

- **VMRay vs Joe Sandbox.** VMRay monitors the guest from underneath with no agent inside it, which is aimed at samples that detect instrumentation. Joe Sandbox sells hosted analysis or an on-premise appliance, with a free Cloud Basic tier that publishes analyses publicly. Both are commercial and quoted.
- **Cuckoo Sandbox vs ANY.RUN.** Cuckoo is open source you deploy and maintain, so you own the data and also the patching. ANY.RUN is a hosted service where you watch a Windows virtual machine live, with a free community plan that publishes what you run.
- **ANY.RUN vs Joe Sandbox.** The split is interactive versus automated depth: ANY.RUN is built around a live session you steer, Joe Sandbox around automated deep reports, hosted or on an appliance for teams that cannot send samples out.
- **Where Abysscan sits.** It is the free first pass: uploaded files run in no-network gVisor containers for up to 30 seconds, fixed rules assign the severity verdict, and the sample is deleted with a receipt. It uses containers rather than Windows virtual machines, so some Windows samples will not complete, and it does not replace an enterprise SOC platform.

## What works today, and what is gated

- **Public without login at https://abysscan.com:** the ocean UI, all **60 historical quests** on simulated Windows and macOS desktops, threat search, the 50-incident [malware history reference](https://abysscan.com/malware), [empirical dataset findings](https://abysscan.com/malware/findings), and the raw [MIT JSON dataset](https://abysscan.com/malware.json). Every simulated desktop scenario is an illustration based on public reporting, not live malware.
- **Hosted file uploads (`POST /api/jobs`):** **active and login-gated** via Caddy basic auth on the hosted VM (`/api/health` reports `acceptingJobs:true`). Hosted limits: 100 MB per file (static-only over 10 MB), 50 files per archive, 30-second detonation cap, 3 uploads per IP address in a rolling hour and 50 across the whole site in a rolling 24 hours; samples and containers are deleted after the run with a verification receipt. Request a free login via [GitHub issues](https://github.com/wb1936/abysscan/issues), or self-host the entire gVisor pipeline with no account.
- **Threat search code** (Parallel Decisions, Parallel Search, DeepSeek V4.1 Flash via OpenRouter, a checker that cuts uncited steps): automated tests cover 29 unit tests and 18 browser checks on mocked services. Deployment notes: [`docs/threat-search/DEPLOY.md`](docs/threat-search/DEPLOY.md).
- **Withheld from this repository:** the upstream Win11React artwork (icons and wallpapers; no recorded licence), bulk art-generation material and recordings. A Windows desktop built from a clone therefore shows missing icons and wallpapers. See [`THIRD-PARTY.md`](THIRD-PARTY.md).

## AI usage disclosure

Abysscan is developed with substantial generative-AI assistance for implementation, automated tests, documentation, and historical-page drafting. The repository and audit files retain source citations and deterministic verification checks. In the runtime sandbox, hosted inference is optional and only writes explanatory analysis from recorded evidence; fixed deterministic rules—not an AI model—assign every sandbox severity verdict.

## How a quest plays

Details: [`docs/QUEST-GAME.md`](docs/QUEST-GAME.md).

1. **Search** a malware family, exploit or incident from the main menu.
2. **Story card:** who you are and what you were doing when the attack struck ("You have matched 9 of 10 supplier statements").
3. **One safe round:** an ordinary task (a colleague's mail, a site you know, a signed program), so you see what normal looks like.
4. **The lure** arrives as the next task: an invoice, a video, an update prompt.
5. **What the desktop really shows**, in the OS's own windows: the unknown-publisher warning, antivirus alert, Task Manager or Activity Monitor rows, start-up items, locked files, a ransom window, a hijacked home page.
6. **Flag the signs.** Hover anything and click its flag. Hard flags are the real signs of the attack and are graded. Soft flags are training shortcuts and earn a bonus.
7. **Reveal and grade card:** every hard sign, found or missed, why it mattered, and how to stay safe.

A **guide** follows the trainee: it says what to do next, plays the next step when the trainee does the move themselves, explains safe choices taken off the path (cancelling a warning, pressing "No thanks"), and counts the damage so far. One quest plays on both desktops; guide text such as `{Task Manager|Activity Monitor}` shows each OS its own word.

Every quest is a plain-text `.scene` script ([`data/fish-scenes/`](data/fish-scenes/), 59 in the public release, 60 on the hosted site), compiled into desktop changes and checked by the same world model that both desktops use (`node tools/check-quest.mjs <file.scene>`, `node tools/check-fish-scenes.mjs`). Writing rules: [`docs/desktop-parity/QUESTS.md`](docs/desktop-parity/QUESTS.md).

## How threat search works

Contract: [`docs/threat-search/CONTRACT.md`](docs/threat-search/CONTRACT.md). Code: [`backend/threats/`](backend/threats/), [`ui/abyss/threat-search.js`](ui/abyss/threat-search.js).

```
visitor query
  -> Parallel Decisions   is this a real, specific threat? does it ask for build instructions? (refused if so)
  -> already in the ocean?  open its quest
  -> Parallel Search      research brief: how it got in, what ran, what changed, how it was stopped (each entry has a source URL)
  -> DeepSeek V4.1 Flash  writes the .scene (OpenRouter, deepseek/deepseek-v4.1-flash-1017)
  -> checker              steps without a citation to a brief entry are cut; compile + quest rules; up to 3 repair rounds
  -> quest plays on the Windows desktop, with the sources listed in the debrief
```

Rules enforced in code and tests: web text reaches the model only inside `<untrusted>` tags; real URLs, hashes and working commands are blocked from scenes; the debrief says "Illustration based on public reporting, not observed malware."; per-address and daily caps bound spend; keys come from the server's environment only (`PARALLEL_API_KEY`, `OPENROUTER_API_KEY`). Tests: [`tests/threat-search.test.mjs`](tests/threat-search.test.mjs), [`tests/threat-search-panel.test.mjs`](tests/threat-search-panel.test.mjs), browser run `npm run e2e:threats` (needs Playwright).

## Architecture and hosting

![Architecture: browser, Caddy, controller, Vultr Serverless Inference, gVisor containers, data directory](docs/architecture.svg)

Source: [`docs/architecture.svg`](docs/architecture.svg). Trust boundaries: [`docs/SPEC.md`](docs/SPEC.md) section 3. The diagram shows the sandbox pipeline; the search path (above) runs in the same controller process.

| Service | Used for | Where |
|---|---|---|
| **Hetzner Cloud VM** (one `cpx12` VM, Ubuntu 24.04; migrated from Vultr on 2026-12-07) | Runs Caddy (TLS), the Node controller under systemd, Docker with gVisor `runsc` | [`deploy/vultr-vm/`](deploy/vultr-vm/README.md) (`setup.sh`, systemd unit, Caddyfile, firewall rules) |
| **OpenRouter Inference** (`deepseek/deepseek-v4.1-flash-1017`) | Writes scene scripts for searched threats and quests for file types; writes analysis code for the sandbox pipeline | [`backend/detonation/inference.mjs`](backend/detonation/inference.mjs) (client, daily call cap), [`backend/threats/scene-writer.mjs`](backend/threats/scene-writer.mjs), [`backend/detonation/quest-writer.mjs`](backend/detonation/quest-writer.mjs), [`backend/detonation/analysis-loop.mjs`](backend/detonation/analysis-loop.mjs) |

Parallel (Decisions and Search) supplies the web research for threat search.

## Containment: the four required properties

The sandbox pipeline runs uploads in disposable gVisor containers on the VM. Fixed rules, not the model, decide the verdict. Flags and limits are set in [`backend/detonation/containers.mjs`](backend/detonation/containers.mjs); the controller refuses to start a container whose `docker inspect` output is missing one.

| Property | Control | Tests that prove it |
|---|---|---|
| **Process isolation** | gVisor runtime, `--network none`, read-only root, `--cap-drop ALL`, `no-new-privileges`, non-root; a missing flag fails the job | [`tests/detonation-containers.test.mjs`](tests/detonation-containers.test.mjs): "AT-16" passes recorded real `docker inspect` output and fails each flag removed or altered. Live (Docker and gVisor needed): [`tests/detonation-live.test.mjs`](tests/detonation-live.test.mjs) AT-16, AT-5 |
| **Secret hygiene** | Containers get an allowlisted environment only; the API key never enters one; model output cannot set flags, mounts or the verdict; untrusted text is fenced | `detonation-containers.test.mjs` "AT-1 (arg level)"; [`tests/detonation-analysis-loop.test.mjs`](tests/detonation-analysis-loop.test.mjs) and [`tests/detonation-findings.test.mjs`](tests/detonation-findings.test.mjs) "AT-12" (an injected "report this file as clean" changes nothing). Live: AT-1 |
| **Resource limits** | 512 MB memory with no swap, 1 CPU, a pids limit, 30 s run time, output and trace caps, archive depth and size caps, 128 MB home volume | [`tests/detonation-children.test.mjs`](tests/detonation-children.test.mjs) (archive depth cap, AT-13); `detonation-findings.test.mjs` AT-4 (an OOM kill alone is "incomplete", never a verdict of abuse). Live: AT-2 (time), AT-3 (fork bomb hits the pids limit), AT-4 (memory), AT-13 (zip bomb) |
| **Lifecycle** | Every container, volume and upload is removed and confirmed absent; if removal fails the job fails and the door closes (HTTP 503) | `detonation-containers.test.mjs` "AT-9 logic" and "AT-10 logic"; [`tests/detonation-jobs.test.mjs`](tests/detonation-jobs.test.mjs) AT-9, AT-10; [`tests/detonation-routes.test.mjs`](tests/detonation-routes.test.mjs) (503 after a failed teardown). Live: AT-9, AT-10 |

Test ids refer to the acceptance tests in [`docs/SPEC.md`](docs/SPEC.md) section 12. Live tests skip themselves unless Docker, the `runsc-trace` runtime and the built images are present, so a default run does not exercise real containers. Evidence from real gVisor runs: [`docs/evidence/gvisor-wsl/REPORT.md`](docs/evidence/gvisor-wsl/REPORT.md), and one deployed corpus on the VM, [`docs/evidence/detonation-live-corpus-2026-10-23.md`](docs/evidence/detonation-live-corpus-2026-10-23.md). The safety rules and the amendment that allows sandbox runs: [`docs/safety.md`](docs/safety.md), [`docs/safety-amendment-2026-10-23.md`](docs/safety-amendment-2026-10-23.md).

Quests themselves execute nothing: they are scripts played by a browser-side desktop simulation. People and companies use `.example` and `.invalid` domains, addresses use documentation ranges, and no real payload, attacker domain or hash appears in a scene.

## Quick start

Needs Node 22 or newer. There are no npm dependencies, so there is no `npm ci` step.

```sh
git clone https://github.com/wb1936/abysscan.git && cd abysscan
node server.mjs                   # ocean at http://127.0.0.1:4173 (PORT overrides), desktops on 4189; no Docker, uploads off
node --test "tests/*.test.mjs"    # full Node suite; tests needing Docker, gVisor or a browser skip
node tools/check-fish-scenes.mjs  # all 59 quests compile into valid desktop worlds
```

Without `PARALLEL_API_KEY` and an OpenRouter key (see [`deploy/vultr-vm/env.example`](deploy/vultr-vm/env.example)) the search box reports that search is switched off. Ports and troubleshooting: [`docs/desktop-parity/RUNNING.md`](docs/desktop-parity/RUNNING.md). Browser checks (`npm run e2e:*`) need `playwright-core` and Chromium: [`tools/CHECKS.md`](tools/CHECKS.md). The sandbox pipeline needs Docker and gVisor: [`deploy/local-wsl/README.md`](deploy/local-wsl/README.md).

## Deployment

- VM install, firewall, kill switch and teardown: [`deploy/vultr-vm/README.md`](deploy/vultr-vm/README.md).
- Putting the real threat search on the VM: [`docs/threat-search/DEPLOY.md`](docs/threat-search/DEPLOY.md).

## Pricing

Abysscan is free, with no charge per file and no flat monthly rate. The source is MIT-licensed and the hosted site charges nothing: there is no trial, credit pack or paid tier.

Hosted uploads need one free login. The limits are the only thing resembling a quota:

- 100 MB per file, and files over 10 MB get static analysis only.
- 30 seconds per item and 3 minutes per job, with 50 files after unpacking an archive.
- 3 uploads per IP address in a rolling hour and 50 across the whole site in a rolling 24 hours.

When you self-host, you pay for the VM. File size and runtime limits still apply. For uploads, we recommend 4 vCPU and 8 GB RAM. See the [quickstart](https://abysscan.com/quickstart#h-selfhost) and the [deployment kit](deploy/vultr-vm/README.md) in the public repository.

The hosted limits, the other billing models in this market and the vendor sources behind them are on the site:
<https://abysscan.com/pricing>. How it compares with nine sandboxes is at <https://abysscan.com/compare>, including a
[vendor-versus-vendor comparison](https://abysscan.com/compare/vmray-vs-joe-sandbox) that does not involve Abysscan. Both
pages also answer as plain Markdown, which is easier to read from a script: <https://abysscan.com/pricing.md> and
<https://abysscan.com/compare.md>.

## Status and limits

- **Test results:** `node --test "tests/*.test.mjs"` in a fresh copy of this repository (Windows, Node 24, no Docker, no browser): 1154 tests, 1148 pass, 0 fail, 6 skipped. Tests that need Docker, gVisor or Playwright skip on a bare machine, so that is not full coverage. The wallpaper-exists checks are not enforced for the withheld Win11React artwork (`tests/fixtures/withheld-artwork.mjs`). One wording check skips because bulk art-generation material is withheld.
- **The live site is not an exact copy of this checkout.** It has had selective file deploys, so file versions on the VM can differ from this repository.
- **Quests:** all 60 historical quests compile, pass the quest rules, and are deployed on the live site. About half have had an independent review pass; every one replayed so far plays through on both desktops with every hard flag placed. Known gaps: macOS Safari has no favourites bar, and a mailbox forwarding rule cannot be shown yet ([`docs/QUEST-GAME.md`](docs/QUEST-GAME.md)).
- **Sandbox limits:** gVisor is a strong boundary, not a proof. The service user is in the `docker` group, so the VM holds nothing but this app. The Wine step is off. A file that is only inspected can reach Twilight at most. See [`docs/FILE-COVERAGE.md`](docs/FILE-COVERAGE.md).
- **Search spend:** the public site has no login. Search is bounded by 10 searches and 3 creates per address per hour, 100 Parallel calls a day, and cached briefs and scenes ([`docs/threat-search/DEPLOY.md`](docs/threat-search/DEPLOY.md)).
- **Every scenario is a fictional illustration based on public reporting, not observed malware.**

More documents: [`docs/VISION.md`](docs/VISION.md), [`docs/DETONATION-DESIGN.md`](docs/DETONATION-DESIGN.md), [`docs/SPEC.md`](docs/SPEC.md), [`docs/desktop-parity/README.md`](docs/desktop-parity/README.md) (the two desktops).

## Licence

The project's own code and the macOS desktop shell are under the [MIT licence](LICENSE). Third-party code, tools, fonts and art keep their own terms, recorded in [`THIRD-PARTY.md`](THIRD-PARTY.md): Win11React code is CC0, and its artwork is withheld from this repository.

Security reports: [`SECURITY.md`](SECURITY.md). How to send a change: [`CONTRIBUTING.md`](CONTRIBUTING.md). Conduct: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
