# The Detonation Ocean

A file detonation sandbox for the Vultr Agent Rush hackathon. A user uploads a file, a Vultr sandbox runs or emulates it, and the effects replay on a fictional Windows or macOS desktop. Each creature is a kind of behaviour, and each depth is how harmful the file proved to be. The agreed design is in [`docs/DETONATION-DESIGN.md`](docs/DETONATION-DESIGN.md); the scripted 30-cell build described below predates it.

Read [`docs/VISION.md`](docs/VISION.md) first. It states what we are building, what the Vultr backend must do, and what is still missing.

## Run it

Double-click `start-hackathon-demo.bat`, or run:

```sh
node tools/start-desktops.mjs
```

It serves the app on <http://127.0.0.1:4173> and the final Windows 11 and macOS shells (`desktop-comparison/previews/win11-final`, `desktop-comparison/previews/macos-final`) on port 4189, loopback only, with Node built-ins. If an older server from this project still holds those ports, the launcher restarts it; it refuses, and stops nothing, when another program holds them. A smoke check then fetches both shells and the world and prints the URLs to open. Ports, troubleshooting and shell rebuilds: [`docs/desktop-parity/RUNNING.md`](docs/desktop-parity/RUNNING.md).

| Page | URL |
|---|---|
| Ocean (main) | `/` |
| 30-cell matrix | `/ocean-profiles.html` |
| One scene | `/desktop.html?profile=<family>-<depth>`, for example `network-abuse-abyss` (the Google Docs OAuth worm) |

Restart the server (Ctrl+C, then start again) after editing `data/ocean-selection.json`; the catalogue loads at startup and the launcher does not detect this change.

## Test

```sh
node build.mjs
node tools/validate-attacks.mjs
node --test tests/*.test.mjs
```

Regenerate the generated docs after editing their JSON: `node tools/generate-ocean-selection-doc.mjs`, `node tools/build-ocean-taxonomy.mjs`, `node tools/build-ocean-menu-taxonomy.mjs`.

## Docs

| File | Purpose |
|---|---|
| [`docs/VISION.md`](docs/VISION.md) | Intent, journey, Vultr plan, honest status |
| [`docs/DETONATION-DESIGN.md`](docs/DETONATION-DESIGN.md) | Upload design: file types, depth tiers, families, creatures, fish, containment |
| [`docs/SPEC-SIMPLE.md`](docs/SPEC-SIMPLE.md) | The plan in plain English, with a word list |
| [`docs/SPEC.md`](docs/SPEC.md) | Build specification: API, pipeline, sandboxes, rule engine, Vultr deployment, acceptance tests, milestones |
| [`docs/desktop-parity/README.md`](docs/desktop-parity/README.md) | **Start here for simulations:** the Windows and macOS training desktops, shared world, scene authoring |
| [`docs/safety.md`](docs/safety.md) | Rules that never change |
| [`docs/hackathon-vultr-proof.md`](docs/hackathon-vultr-proof.md) | Gated hackathon proof route and what remains |
| [`docs/vultr-deployment.md`](docs/vultr-deployment.md) | Per-run Vultr instance path (mock-tested, not live) |
| [`docs/ocean-selection.md`](docs/ocean-selection.md) | The 60 scenarios (generated) |
| [`docs/ocean-taxonomy.md`](docs/ocean-taxonomy.md), [`docs/ocean-menu-taxonomy.md`](docs/ocean-menu-taxonomy.md) | Taxonomies (generated) |
| [`docs/source-audit.md`](docs/source-audit.md), [`docs/source-audit-excerpts.md`](docs/source-audit-excerpts.md) | Source review of the 50 historical entries |

Nothing here is deployed to Vultr, and every scene is fictional and local.
