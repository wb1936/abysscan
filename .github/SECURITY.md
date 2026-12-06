# Security

Abysscan is a **free, open-source malware sandbox**: an uploaded file detonates in a gVisor-isolated container with no network, a fixed rule engine sets the severity verdict from observed evidence, and the sample and containers are deleted with a receipt. It also runs training quests on a simulated desktop; everything on those desktops is fictional. Live site: https://abysscan.com (`demo.abysscan.com` and `www.abysscan.com` redirect to it). Hosted uploads require a login; how to request one: https://abysscan.com/pricing.

## Report a vulnerability

Please **do not** open a public issue for a security problem in the live site, the sandbox pipeline, or the threat-search keys.

Email **willbird1936@gmail.com** with:

- which host or repository path is affected
- steps to reproduce
- impact (data exposure, sandbox escape, spend, impersonation)

We will acknowledge the report and say what we will change. There is no bug bounty.

## What this service does and does not do

- Uploaded samples run only inside gVisor-isolated containers with no network access; the sample, containers and working copies are deleted and confirmed absent, and the deletion is recorded in a receipt. Limits: https://abysscan.com/privacy
- Quest scenes are illustrations based on public reporting. They must not contain real URLs, hashes or working attack commands.
- Inference keys and Parallel keys live only in the server environment, never in this repository.

If you find a secret in a clone, treat it as leaked: rotate it and tell us.

## Dependabot alerts on this repository

GitHub scans every `requirements*.txt` and `package-lock.json` in the tree. Most of the open alerts are **not the live demo**:

- `deploy/detonation/analyse/analyse-lock-candidate.hashes` (was a `requirements-*.candidate.txt`) is a **candidate pin list only**. Nothing in the analyse image or the VM installs it. See [`docs/evidence/containment-code-only/analyse-lock-candidate.md`](docs/evidence/containment-code-only/analyse-lock-candidate.md).
- `desktop-comparison/win11-final/package-lock.json` is the withheld Win11React desktop's lockfile. That artwork is not in this clone; the Node app itself has **no npm dependencies**.
- The live site at https://demo.abysscan.com is a Node controller with no visitor-supplied malware and with file upload retired.

