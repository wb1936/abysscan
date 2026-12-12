# Security

Abysscan is a free, open-source [malware sandbox](https://abysscan.com/malware-sandbox) and threat simulator. You don't need an account to look up a threat or play a [training quest](https://abysscan.com/malware-simulation). Sign in to upload a file for analysis. Abysscan accepts files up to [100 MB](https://abysscan.com/pricing#h-model). Files over 10 MB get static checks only.

## Report a vulnerability

Please **do not** open a public issue for a security problem in the live site, the sandbox pipeline, or the threat-search keys.

Use [GitHub's private reporting form](https://github.com/wb1936/abysscan/security/advisories/new) and include:

- which host or repository path is affected
- steps to reproduce
- impact (data exposure, sandbox escape, spend, impersonation)

We will acknowledge the report and say what we will change. There is no bug bounty.

## What this service does not do

- Unauthenticated public browsing and historical desktop quests do not download, store, or execute live malware.
- Scene scripts are illustrations based on public reporting. They must not contain real URLs, hashes or working attack commands.
- Inference keys and Parallel keys live only in the server environment, never in this repository.

If you find a secret in a clone, treat it as leaked: rotate it and tell us.

## Dependabot alerts on this repository

GitHub scans every `requirements*.txt` and `package-lock.json` in the tree. Most of the open alerts are **not the live demo**:

- `deploy/detonation/analyse/analyse-lock-candidate.hashes` (was a `requirements-*.candidate.txt`) is a **candidate pin list only**. Nothing in the analyse image or the VM installs it. See [`docs/evidence/containment-code-only/analyse-lock-candidate.md`](../docs/evidence/containment-code-only/analyse-lock-candidate.md).
- `desktop-comparison/win11-final/package-lock.json` is the withheld Win11React desktop's lockfile. That artwork is not in this clone; the Node app itself has **no npm dependencies**.

