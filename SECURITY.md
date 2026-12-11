# Security

**Abysscan** ([https://abysscan.com](https://abysscan.com)) combines safe historical desktop malware simulations with an optional isolated gVisor malware sandbox. `demo.abysscan.com` and `www.abysscan.com` 301-redirect to `https://abysscan.com`.

- **Public browsing and training quests:** All 60 historical Windows and macOS desktop simulations, threat search, and the malware history reference are public with no login and do not run live malware.
- **Hosted file uploads (`POST /api/jobs`):** Active and login-gated through Caddy basic auth on the Hetzner Cloud VM (`/api/health` reports `acceptingJobs:true`). Uploaded files run inside ephemeral gVisor (`runsc`) containers with `--network none`, read-only root, and all Linux capabilities dropped, then both samples and containers are deleted with a verification receipt.

## Report a vulnerability

Please **do not** open a public issue for a security problem in the live site, the sandbox pipeline, or the threat-search keys.

Use [GitHub's private reporting form](https://github.com/wb1936/abysscan/security/advisories/new) and include:

- which host or repository path is affected
- steps to reproduce
- impact (data exposure, sandbox escape, spend, impersonation)

We will acknowledge the report and say what we will change. There is no bug bounty.

## What this service does not do

- Unauthenticated public browsing and historical desktop quests do not download, store, or execute live malware.
- Scene scripts are illustrations based on public reporting. They must not contain live malware URLs, payloads, or working attack commands.
- Hosted file detonation does not allow outbound container networking and does not retain submitted samples after the run completes.
- Inference keys (OpenRouter) and Parallel keys live only in the server environment, never in this repository.

If you find a secret in a clone, treat it as leaked: rotate it and tell us.

## Dependabot alerts on this repository

GitHub scans every `requirements*.txt` and `package-lock.json` in the tree. Most of the open alerts are **not the live site**:

- `deploy/detonation/analyse/analyse-lock-candidate.hashes` (was a `requirements-*.candidate.txt`) is a **candidate pin list only**. Nothing in the analyse image or the VM installs it. See [`docs/evidence/containment-code-only/analyse-lock-candidate.md`](docs/evidence/containment-code-only/analyse-lock-candidate.md).
- `desktop-comparison/win11-final/package-lock.json` is the withheld Win11React desktop's lockfile. That artwork is not in this clone; the Node controller itself has **no npm dependencies**.
- The live site at https://abysscan.com runs the zero-dependency Node controller behind Caddy basic auth for `POST /api/jobs`, with dynamic runs isolated inside no-network gVisor containers.