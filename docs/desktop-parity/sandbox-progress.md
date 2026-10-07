# Sandbox progress and Vultr resource ledger

Append-only. Every Vultr resource this work creates or deletes is logged here immediately (ids only, never the API key).
Rule: only resources recorded as created below may be deleted. The pre-existing instance `Cyber` (`ee56f6c1-60dd-4cb9-b5d9-950afa41bea2`, lhr, vc2-2c-4gb) belongs to the user and is never touched.

## State log

- Docker: image built, 17/17 kinds and 60/60 scenarios ran with `--network none`, teardown confirmed, receipts in `sandbox-receipts/docker-*.json`.
- Code: `backend/sandbox/*`, `tools/sandbox/run.mjs`, `deploy/sandbox/Dockerfile`, `backend/guest-agent.mjs` route `/internal/sandbox/run`, `VultrComputeAdapter.runSyntheticAttack`. Sandbox + guest-agent tests: 59/59 pass.
- Vultr check (after harness crashes): account holds exactly 1 instance (`Cyber`, not mine), 0 snapshots, 0 VPCs, 0 firewall groups, 0 SSH keys created by me. No resources of mine exist. Key present at the brain secrets path; never printed or written.
- Plan (Option 1, approved): flagship `google-docs-oauth-2017` (abyss, attackKind `mass-mail-worm`). VPC + firewall group; builder -> snapshot -> delete builder; controller (jump host in the VPC) + one private-only guest from the snapshot via the gated `VultrComputeAdapter`; delete everything; keep the snapshot only if documented.

## Resource ledger (created / deleted)

- 2026-10-07T15:54:51.203Z CREATED ssh-key `e5f34193-4c29-4916-ba9b-ab0ca474a512` (temporary key for builder and controller, private half in the OS temp directory)
- 2026-10-07T15:54:51.726Z CREATED vpc `6232477a-8c7b-49c2-acb4-93ed3c4d5ef3` (ocean-sandbox-vpc 10.77.0.0/24 lhr)
- 2026-10-07T15:54:51.902Z CREATED firewall `687da3eb-953c-481a-8a8e-1fe476ea8de7` (ocean-sandbox-fw: inbound tcp/22 from the operator /32 only)
- 2026-10-07T15:55:08.373Z CREATED instance `dcff6284-acfd-4d1f-8a46-ac7ba748d37c` (ocean-sandbox-builder, vc2-1c-1gb, lhr, tag ocean-sandbox-builder)
- 2026-10-07T15:56:44.339Z stage builder failed: tar failed: tar (child): Cannot connect to C: resolve failed
tar: Child returned status 128
tar: Error is not recoverable: exiting now

- 2026-10-07T15:58:27.501Z builder ready; image digest e1073b4f1cb806fba6a0bfafa3bce82c4b0cde6765c54cecf7dd1ac92737300b
- 2026-10-07T15:58:51.977Z CREATED snapshot `3cca6852-4a81-4342-a63b-42cff48e02be` (guest image, digest e1073b4f1cb806fba6a0bfafa3bce82c4b0cde6765c54cecf7dd1ac92737300b)
- 2026-10-07T16:06:11.736Z snapshot `3cca6852-4a81-4342-a63b-42cff48e02be` complete
- 2026-10-07T16:06:12.650Z DELETED instance `dcff6284-acfd-4d1f-8a46-ac7ba748d37c` (confirmed: GET returns 404)
- 2026-10-07T16:06:33.233Z CREATED instance `cd2ab640-7c02-4e7b-b3f4-7b677d18abfa` (ocean-sandbox-controller, vc2-1c-1gb, lhr, tag ocean-sandbox-controller)
- 2026-10-07T16:07:48.682Z controller ready, VPC address 10.77.0.3; interfaces: lo 127.0.0.1/8; enp1s0 209.250.224.172/23; enp8s0 10.77.0.3/24
- 2026-10-07T16:08:04.106Z stage run failed: Invalid Vultr region.
- 2026-10-07T16:09:25.140Z stage run failed: Invalid Vultr region.
- 2026-10-07T16:10:09.181Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T16:10:13.138Z stage run failed: Refused path /instances/vultr/not-created
- 2026-10-07T16:50:07.463Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T16:50:10.511Z run finished: ok=false status=failed teardownConfirmed=false error=Vultr API returned HTTP 400.
- 2026-10-07T16:50:50.382Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T16:50:52.228Z run finished: ok=false status=failed teardownConfirmed=false error=Vultr API returned HTTP 400. Server add failed: The selected VPC does not have a NAT gateway. Deploy a NAT gateway on this VPC before creating a VPC-only instance.
- 2026-10-07T16:52:07Z CREATED nat-gateway `f65afd19-e72e-44e9-b1d1-17b7e11ce4dd` on vpc 6232477a (Vultr requires it for VPC-only guests; guest nftables still allows only the controller, so no egress) [orchestrator]
- 2026-10-07T16:54:22.091Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T16:54:26.285Z CREATED instance `797252dc-0f66-4dc6-9dd3-8cad7d71594e` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T16:56:45.994Z run finished: ok=false status=failed teardownConfirmed=false error=Vultr instance 797252dc-0f66-4dc6-9dd3-8cad7d71594e failed preflight and teardown was not confirmed.
- 2026-10-07T17:01:03Z DELETED instance `797252dc-0f66-4dc6-9dd3-8cad7d71594e` (guest that failed preflight while locked; confirmed: GET returns 404) [orchestrator]
- 2026-10-07T17:04:39.422Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T17:04:44.560Z CREATED instance `d3c4c72d-d22d-46fc-821e-610b66839f35` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T17:07:52.757Z run finished: ok=false status=failed teardownConfirmed=true error=Vultr instance is not confirmed private-only.
- 2026-10-07T17:08:48.713Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T17:08:52.955Z CREATED instance `18116838-b131-47c4-aa16-c9b12d8eeca6` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T17:12:13.716Z run finished: ok=false status=failed teardownConfirmed=true error=Private guest request failed or timed out.
- 2026-10-07T17:20:23.374Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T17:20:27.782Z CREATED instance `2328edba-3bfc-4e0d-a1af-11e1bd7065c1` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T17:35:43.068Z run finished: ok=false status=failed teardownConfirmed=true error=Vultr API returned HTTP 404. instance not found
- 2026-10-07T17:40:50.398Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 3cca6852-4a81-4342-a63b-42cff48e02be
- 2026-10-07T17:40:54.824Z CREATED instance `b09ef378-7537-4e2d-95e4-d0ac129688cc` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T17:55:57.194Z run finished: ok=false status=failed teardownConfirmed=true error=Vultr API returned HTTP 404. instance not found
- 2026-10-07T18:05:00Z ROOT CAUSE of the refused guest port: brz-guest-agent.service had RestrictAddressFamilies without AF_NETLINK, so `nft list ruleset` inside the unit fails (mnl.c:61 Unable to initialize Netlink socket: Address family not supported by protocol), verifyNftablesPolicy returns verified:false and the agent fail-closes without listening. Reproduced on the controller with systemd-run + the unit sandbox properties in a netns (exit 3 without AF_NETLINK, ruleset printed with it). Fix: AF_NETLINK added to the unit; image build script now also proves the real unit starts and attests. Superseded snapshot `3cca6852-4a81-4342-a63b-42cff48e02be` is deleted after the new snapshot completes. Orphan guest `b09ef378-7537-4e2d-95e4-d0ac129688cc` from the 17:40Z run was gone (deleted by the adapter) before this point.
- 2026-10-07T18:00:02.784Z CREATED instance `29e7acb4-256d-4da7-8eca-e50c6ce48d72` (ocean-sandbox-builder, vc2-1c-1gb, lhr, tag ocean-sandbox-builder)
- 2026-10-07T18:01:56.155Z stage builder failed: Image build failed (see sandbox-receipts/vultr-image-build.log, exit 1).
- 2026-10-07T18:03:01.457Z builder ready; image digest 1fcd1245ac7c2b5ba4789835c0a50e5cabc6153e6fc661d3b9d2e086a83250e6
- 2026-10-07T18:04:36.281Z CREATED snapshot `613e1cbb-973d-496d-a30f-a5a642576b0a` (guest image, digest 1fcd1245ac7c2b5ba4789835c0a50e5cabc6153e6fc661d3b9d2e086a83250e6)
- 2026-10-07T18:11:53.393Z stage snapshot failed: The operation was aborted due to timeout
- 2026-10-07T18:13:47.747Z snapshot `613e1cbb-973d-496d-a30f-a5a642576b0a` complete
- 2026-10-07T18:13:48.997Z DELETED instance `29e7acb4-256d-4da7-8eca-e50c6ce48d72` (confirmed: GET returns 404)
- 2026-10-07T18:14:25.043Z DELETED snapshot `3cca6852-4a81-4342-a63b-42cff48e02be` (confirmed: GET returns 404)
- 2026-10-07T18:14:43.151Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 613e1cbb-973d-496d-a30f-a5a642576b0a
- 2026-10-07T18:15:14.850Z CREATED instance `2318fa27-bdc2-479e-8f2e-a7d5094eb201` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T18:34:55Z DELETED instance `2318fa27-bdc2-479e-8f2e-a7d5094eb201` (guest orphaned when the worker runner died mid-run; confirmed: GET returns 404) [orchestrator]
- 2026-10-07T18:35:19.997Z run starting: google-docs-oauth-2017 (mass-mail-worm), one gated guest from snapshot 613e1cbb-973d-496d-a30f-a5a642576b0a
- 2026-10-07T18:35:24.254Z CREATED instance `144585e3-8509-4299-bb52-d349bc6ba5c3` (guest, vc2-1c-1gb, lhr, created by VultrComputeAdapter, tags blast-radius-zero/brz-run-live-google-docs-oauth-2017/ephemeral-synthetic)
- 2026-10-07T18:50:44.623Z run finished: ok=false status=failed teardownConfirmed=true error=Vultr API returned HTTP 404. instance not found
- 2026-10-07T18:51:27Z CREATED instance `27af24df-d9e0-48a2-b61a-7c3babc79e14` (ocean-sandbox-debug, from snapshot 613e1cbb, VPC-only, ssh only from the controller; read boot logs, no attack) [orchestrator]
