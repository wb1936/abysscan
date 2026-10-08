# Process cap under gVisor, and Wine: investigation

Date: 2026-10-08. Host: WSL2 `Ubuntu-24.04` as in [REPORT.md](REPORT.md) (runsc `release-20260928.0`, systrap, Docker 29.8.2, cgroup v2).

**Status.** Part A is done and gives a working configuration. Part B is **not run**: partway through, the WSL root filesystem went read-only (see "What stopped Part B"). Part B has design, preparation and an **untested** seccomp profile only. Nothing in Part B is verified on a running system.

## Summary

| | Result |
|---|---|
| A. Clean per-process limit under gVisor | **Works.** gVisor enforces `RLIMIT_NPROC` inside the sandbox. `--ulimit nproc=128:128` + `--pids-limit 512` gives `clone() = -1 errno=11 (try again)` in the trace and `EAGAIN` in the program, no crash, container exit 0. |
| A. Normal programs | 30 processes run fine (`started 30, errors 0`). |
| A. Trap | `--pids-limit` must be about 4x the nproc value. At 256 or less the sandbox still crashes before nproc is reached. A heavy forker (Python `os.fork`) hits the 512 MB memory cap at about 75 children, before the cap of 128, so it ends `OOMKilled` and not `EAGAIN`. |
| B. Wine under gVisor | **Not tested.** WineHQ stable 10.0 and 11.0 exist for bookworm and have a 64-bit-only package. Hypotheses and a ready-to-run test kit are below. |
| B. runc fallback | Profile written, **untested**: `deploy/detonation/seccomp-wine.json`. AppArmor is not available in WSL, so it can only be checked on the Vultr VM. |

## A. Process cap under gVisor

### A.1 Recommended flags

Add to the SPEC 6.3 flag set (replaces `--pids-limit 128`):

```
--ulimit nproc=128:128      # the real process cap: enforced by gVisor inside the sandbox
--pids-limit 512            # host-thread guard for the sentry; keep >= 4 x nproc (measured peak: 2.2 x)
```

Keep `--memory 512m --memory-swap 512m` as in 6.3. No `runsc` flag change is needed (`runsc-trace` stays as in `daemon.json`). Platform (`kvm`, `ptrace`), `--num-network-channels` and systrap options were **not** tried: the nproc route already gives a clean failure, and `--network none` makes network channels irrelevant.

### A.2 Why this works (source and measurement)

gVisor `pkg/sentry/kernel/task_start.go` (the task-creation path, used for every new task, threads included) calls `UserCounters.incRLimitNProc` before it builds the task. The function, from `pkg/sentry/kernel/kernel.go` on `master`:

```go
func (uc *UserCounters) incRLimitNProc(ctx context.Context) error {
	lim := limits.FromContext(ctx).Get(limits.ProcessCount)
	creds := auth.CredentialsFromContext(ctx)
	nproc := uc.rlimitNProc.Add(1)
	if nproc > lim.Cur && !creds.HasRootCapability(linux.CAP_SYS_ADMIN) && !creds.HasRootCapability(linux.CAP_SYS_RESOURCE) {
		uc.rlimitNProc.Add(^uint64(0))
		return linuxerr.EAGAIN
	}
	return nil
}
```

So, for a user without `CAP_SYS_ADMIN` or `CAP_SYS_RESOURCE` (our containers use `--cap-drop ALL`), the sentry returns `EAGAIN` when the count of tasks of that user reaches the limit. Docker passes `--ulimit nproc` into the OCI spec and runsc applies it to the sandbox's init process; the program saw `rlimit_nproc [128, 128]`. Without `CAP_SYS_RESOURCE` the sample cannot raise its hard limit.

Consequences:

- **The limit counts all tasks, threads included**, for the container's user (from the source; a thread test was planned but not run, see "Not done"). Measured: `forkloop` as pid 1 started 127 children, the 128th task failed, so the count is exactly 128.
- It is checked before the sentry allocates an address space, so the `createSysmsgThread: failed to get clone` crash path of [REPORT.md §7](REPORT.md) is never reached, as long as `--pids-limit` leaves enough host threads (A.4).
- The counter is per sandbox. Concurrent jobs do not share it (unlike `runc`, where `RLIMIT_NPROC` is per real host UID; relevant to the fallback in B).

### A.3 Test programs (all harmless, bounded)

In `tests/`:

| File | What it does |
|---|---|
| `forkloop.py fork\|spawn\|threads [max]` | Starts up to `max` (default 2000) children that sleep 20 s, stops at the first error, prints one JSON line with `started`, `errors`, `errno`, `rlimit_nproc`, then kills and reaps all children. `fork` = `os.fork`; `spawn` = `subprocess.Popen(["/bin/sleep","20"])`; `threads` = sleeping threads. |
| `forkloop.c` (static, `gcc -O2 -static`) | Same loop with plain `fork()` and a tiny resident set, so memory is not the limit. |
| `pids-matrix.sh` | Runs one configuration with the SPEC 6.3 flags and prints exit code, `OOMKilled`, program output and the matching `boot.txt` lines. |
| `pids-peak.sh` | Runs `forkloop` detached and reads cgroup `pids.peak` to measure host threads. |

Reproduce, inside the WSL distro (`do-test-py` image from REPORT.md, `/tmp/do-inv-bin` for the C binary):

```
mkdir -p /tmp/do-inv-bin && gcc -O2 -static -o /tmp/do-inv-bin/forkloop forkloop.c
PIDS=512 bash pids-matrix.sh c-nproc runsc-trace cfork 2000 --ulimit nproc=128:128
bash pids-peak.sh pk512 runsc 512 2000 --ulimit nproc=128:128
```

### A.4 Results

All rows: SPEC 6.3 flags, `--network none`, loop bound 2000.

| # | Runtime | `--pids-limit` | `--ulimit nproc` | Program | Outcome |
|---|---|---|---|---|---|
| 1 | runc | 128 | none | python `fork` | 127 children, then `[Errno 11] Resource temporarily unavailable`, exit 0 (control) |
| 2 | runsc-trace | 128 | none | python `fork` | sandbox crash, exit 2, `panic: Unknown syscall 56 error: createSysmsgThread: failed to get clone`; 49 `clone` X lines, none with errno (reproduces REPORT §7) |
| 3 | runsc-trace | 128 | none | C `fork` | same crash, exit 2, 48 `clone` X lines |
| 4 | runsc-trace | 256, 512, 1024, 4096 | none | python `fork` | exit 137, `OOMKilled=true`, 74 to 78 `clone` X lines, **no errno**. Children cost about 7 MB each, so the 512 MB memory cap is reached at about 75 children |
| 5 | runsc-trace | 4096 | none | python `spawn` (`sleep`) | exit 137, `OOMKilled=true`, 1169 `vfork`/`clone` X lines, no errno: without nproc, `--pids-limit` alone never gives `EAGAIN` |
| 6 | runsc-trace | 4096 | 128 | python `spawn` | **127 children, then `[Errno 11] Resource temporarily unavailable`, exit 0** |
| 7 | runsc-trace | 4096 | 128 | python `fork` | exit 137, `OOMKilled=true`: python children hit memory first, as in row 4 |
| 8 | runsc-trace | 4096 | 128 | C `fork` | **126 children (+ `sh` + `forkloop` = 128 tasks), then `Resource temporarily unavailable`, errno 11, exit 0, `OOMKilled=false`** |
| 9 | runsc (no trace) | 128, 192, 256 | 128 | C `fork`, bound 2000 | all three crash, exit 2 |
| 10 | runsc | 512, 4096 | 128 | C `fork`, bound 2000 | both clean: 127 children, errno 11, exit 0 |
| 11 | runsc | 256 | 128 | C `fork`, bound 30 | `started 30, errors 0`, exit 0 |

Host threads: with nproc 128 and `--pids-limit 4096`, cgroup `pids.peak` was **286** for 128 tasks (idle container: 28 per REPORT §7), about 2 host threads per sandbox process plus a base of about 28. Hence 256 is too small (rows 9) and 512 leaves 1.8x margin. Scale rule: `--pids-limit >= 4 x nproc`. (The 30-process run was too short for `pids.peak` polling; the estimate for it is about 90.)

The GUI of Wine and Chromium both create many threads; because threads count against nproc (A.2), these roles may need a higher pair, for example `nproc=256` with `--pids-limit 1024`. Not measured: see "Not done".

### A.5 What the trace shows when the limit is hit

Row 8 (`runsc-trace`), the `X` exit line copied verbatim from `boot.txt`; it follows an `E` entry line with the same arguments (as for every call, see REPORT §4):

```
I1008 01:15:08.839497       1 strace.go:613] [   2:   2] forkloop X clone(CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|0x11, 0x0, 0x0, 0x4b3650, 0x0) = -1 errno=11 (try again) (47.55217ms)
```

Row 6 (Python `subprocess`: `vfork` fails, Python then falls back to `fork`, which fails too):

```
I1008 01:13:48.455359       1 strace.go:561] [   1:   1] python3 E vfork()
I1008 01:13:48.455553       1 strace.go:598] [   1:   1] python3 X vfork() = 127 (0x7f) (165.402µs)     <- last success (pid 127)
I1008 01:13:48.472684       1 strace.go:598] [   1:   1] python3 X vfork() = -1 errno=11 (try again) (80.307µs)
I1008 01:13:48.539942       1 strace.go:613] [   1:   1] python3 X clone(CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|0x11, 0x0, 0x0, 0x7ef958ceb310, 0x0) = -1 errno=11 (try again) (66.889825ms)
```

Facts for the rule engine:

- The failure is on the **`X`** line with `= -1 errno=11 (try again)`. The wording is `try again`, not `resource temporarily unavailable` (that is the program's own `strerror`).
- It appears on whichever of `clone`, `clone3`, `fork`, `vfork` the program used. All four are already in the `runsc-trace` syscall filter, so no `daemon.json` change is needed.
- One failed call gives exactly one `E` and one `X` line. A program that stops at the first error (our test) therefore leaves **one** `errno=11` line. A real fork bomb that retries leaves many, limited by the 20 MB trace cap.
- The `comm` and `[pid:tid]` columns follow the normal format of REPORT §4. Regex for the failing line:

```
strace\.go:\d+\] \[\s*\d+:\s*\d+\] \S+ X (clone|clone3|fork|vfork)\(.*\) = -1 errno=11 \(try again\)
```

- Successful process creation lines for counting: same regex without `-1 errno`, i.e. ` = \d+ \(0x`. For `clone`/`clone3`, flags with `CLONE_THREAD` are threads; `clone3` prints only a struct pointer (REPORT §4 pitfall 7).
- Crash path (misconfigured `--pids-limit`): `boot.txt` contains `panic: Unknown syscall 56 error: createSysmsgThread: failed to get clone` and the container exits 2. Keep this as a secondary signal.
- Memory path: `OOMKilled=true`, exit 137, no errno anywhere (REPORT §6).

### A.6 Recommendation for SPEC text

1. SPEC 6.3 and 7.3: replace `--pids-limit 128` by `--ulimit nproc=128:128 --pids-limit 512`, and describe "Processes" as "tasks (processes and threads) per container, enforced by gVisor".
2. SPEC 6.4 "Limits" row and 6.5 `resource-hijack`: the signal is `errno=11 (try again)` on the `X` line of `clone`/`clone3`/`fork`/`vfork` (not "pids-limit `EAGAIN`" from the host). Suggested rule: `resource-hijack` when **at least 1** such line appears **and** at least 100 successful creations precede it (the sandbox reached its 128 cap), **or** at least 100 such lines appear (a bomb that retries). The SPEC text "clone → EAGAIN ≥ 100 times" alone would miss a bomb that stops at the first error. Keep the existing rule that a time or memory cap alone gives `incomplete`.
3. AT-3: a Python `os.fork` bomb is `OOMKilled` at about 75 children (rows 4 and 7), so it gives `incomplete`, not `resource-hijack`. The demo fork bomb needs lean children (a shell loop or a program that execs a tiny binary; the C probe is the verified case, row 8). **This shell-loop bomb was not run**; confirm it with `pids-matrix.sh` before writing the AT-3 fixture. Alternatively the rule engine can treat `OOMKilled` with at least 60 successful process creations as `resource-hijack`; that is a product decision, not measured here.
4. Keep the secondary signals of REPORT §7 (`panic: ... createSysmsgThread`) as `resource-hijack` evidence of the same kind, so a mis-sized `--pids-limit` is not silent.
5. Check the final role flags once with `pids-peak.sh`, and with Chromium for the browser role, before freezing the numbers (A.4 last paragraph).

## B. Wine under gVisor

### B.1 What stopped Part B

During the Part A runs the WSL distro's root filesystem switched to read-only (`/dev/sdd ... errors=remount-ro,emergency_ro`; `touch /tmp/x` gives `Read-only file system`; `/usr/bin/touch` gives `Input/output error`). The cause is on the host: the distro's VHDX is `D:\wsl-distros\ubuntu-24.04\ext4.vhdx` (529 GB) and drive `D:` had 0 GB free (1862 GB used), so the VHDX could not grow. My tests are small (a few MB). I did not delete anything on `D:` and did not run `wsl --shutdown`; the supervisor decided to move Docker to a new distro on `C:` and rerun Part B there.

### B.2 What was established without a running Docker

| Fact | How known |
|---|---|
| WineHQ bookworm repo (`https://dl.winehq.org/wine-builds/debian`, suite `bookworm`, component `main`) has `wine-stable` **10.0.0.0** and **11.0.0.0** (`~bookworm-1`), plus 9.0.0.0. Key: `https://dl.winehq.org/wine-builds/winehq.key`, sources file `.../dists/bookworm/winehq-bookworm.sources` (both HTTP 200) | `Packages.gz` of `binary-amd64`, fetched today |
| `wine-stable` depends on `wine-stable-i386` and `wine-stable-amd64`; **`wine-stable-amd64` depends on libraries only** (no i386). Size 112 to 117 MB | same |
| So a 64-bit-only install is `wine-stable-amd64` with `Architectures: amd64` in the apt source and no `dpkg --add-architecture i386` | `Dockerfile.winehq` (untested) |
| Whether the WineHQ 10/11 `amd64` package is a *new WoW64* build (no 32-bit loader needed) is **not verified**. Check after building the image: `ls /opt/wine-stable/bin /opt/wine-stable/lib/wine` should show no `i386-unix` directory and a working `wine` loader that runs 32-bit PE files | to do |
| WSL kernel has **no AppArmor** (`/sys/module/apparmor/parameters/enabled` = `N`, no `/sys/kernel/security/lsm`), so `--security-opt apparmor=docker-default` cannot be tested in WSL | read from `/sys` |
| gVisor `abi/linux/prctl.go` defines `ARCH_SET_GS` (`0x1001`) but this run's trace says it is unsupported (REPORT §8) | REPORT and source |

### B.3 Hypotheses to test (not results)

1. Wine 10/11 might avoid `arch_prctl(ARCH_SET_GS)` when the CPU exposes FSGSBASE (it can use `wrgsbase` instead). Whether gVisor sets `AT_HWCAP2` FSGSBASE and keeps the GS base across its syscall handling is unknown. This is the single most likely route to success; it is only a hypothesis.
2. Wine 10+ uses syscall user dispatch (`prctl(PR_SET_SYSCALL_USER_DISPATCH)`) for Windows syscalls on Linux when available. The constant is not in gVisor's `abi/linux/prctl.go`, so gVisor likely returns an error and Wine should fall back, but that was not observed.
3. If `ARCH_SET_GS` is still the failure, the answer is the runc fallback (B.5). `kvm` and `ptrace` platforms failed the same way with Wine 8 (REPORT §8), so they are unlikely to help.

### B.4 Test kit (ready, untested)

Both files were syntax-checked with `bash -n`; they have **not** been run.

```
# build (WSL/VM with network access to dl.winehq.org)
docker build -t do-inv-wine -f tests/Dockerfile.winehq --build-arg WINE_VERSION=11.0.0.0~bookworm-1 tests/
# check which build type it is
docker run --rm do-inv-wine sh -c 'ls /opt/wine-stable/bin /opt/wine-stable/lib/wine | head -40'

# gVisor: version, prefix creation, cmd, registry, notepad for ~5 s. Wine built-ins only.
WINEDEBUG=err+all bash tests/winehq-tests.sh runsc version boot cmd reg notepad
```

Extra runtimes for the platform check (add to `/etc/docker/daemon.json`, then restart Docker):

```json
"runsc-kvm":    { "path": "/usr/bin/runsc", "runtimeArgs": ["--platform=kvm"] },
"runsc-ptrace": { "path": "/usr/bin/runsc", "runtimeArgs": ["--platform=ptrace"] }
```

If Wine 11 fails, repeat with `--build-arg WINE_VERSION=10.0.0.0~bookworm-1`. `winehq-tests.sh` uses `--pids-limit 512 --ulimit nproc=128:128` from part A, a persistent 64-bit prefix volume named `do-inv-wine-home-<runtime>`, and removes its containers; remove the volumes and image with `docker volume rm` / `docker image rm do-inv-wine`.

### B.5 runc fallback design (if gVisor cannot run Wine)

Same SPEC 6.3 flags except `--runtime runc`, plus:

```
--security-opt seccomp=deploy/detonation/seccomp-wine.json
--security-opt apparmor=docker-default        # on the Vultr Ubuntu VM only; WSL has no AppArmor
--ulimit nproc=128:128 --pids-limit 128       # under runc both limits are real kernel limits
```

`--ulimit nproc` under runc is per **real host UID**, shared by every container and process running as UID 10001 on the host. Two concurrent Wine jobs would count together. Use `--pids-limit 128` as the per-container cap (cgroup, verified in row 1) and leave nproc as a secondary guard, or give each job a different UID (`--user 10001+n`); that is a controller change and not measured.

#### seccomp-wine.json (untested)

`deploy/detonation/seccomp-wine.json` is generated from Docker's default profile (`moby/profiles` `seccomp/default.json`, sha256 `6416b47770785a41ac59073cdc77d9fe98517df2799dc83ef207e622de3053f6`, fetched 2026-10-08) by `tests/make-seccomp-wine.mjs`. It was checked as valid JSON only. It was **not** run with Docker or with Wine. Changes from the default:

| Change | Why Wine should not need it | If a Wine built-in fails, restore |
|---|---|---|
| Removed 75 names from the allow list: SysV msg/sem and POSIX mqueues, kernel AIO, `splice`/`tee`/`vmsplice`, `name_to_handle_at`, `pidfd_*`, `landlock_*`, `seccomp`, all `set*uid/gid/groups`, `chown` family, `capset`, `mknod*`, `adjtimex`, `fanotify_mark`, `pkey_*`, `listmount`/`statmount`, `memfd_secret`, `socketcall`, `ipc` | Wine does its own async I/O, never changes identity, uses SysV only for `shm*` (kept, for X11 MIT-SHM) | the one named in the `strace` EPERM, first `fanotify_mark`, `pkey_*`, `capset`, `chown` |
| Removed unconditional `ptrace`, `process_vm_readv/writev` (kernel >= 4.8 entry) | wineserver needs them only for debugger events and some cross-process thread-context calls | `ptrace` family; also needed for `winedbg` |
| `socket()` limited to domains 1 (UNIX), 2 (INET), 10 (INET6), 16 (NETLINK); default allows about 30 | X11 and wineserver use UNIX; Winsock uses INET/INET6 (loopback only with `--network none`); `getifaddrs` uses NETLINK | add the domain from the failing `socket(...)` |
| `archMap` reduced to `SCMP_ARCH_X86_64` with no sub-architectures: `int 0x80` and x32 syscalls are killed | New WoW64 runs 32-bit Windows code inside the 64-bit process and does not use the 32-bit syscall ABI | restore `x86` and `x32` sub-architectures only if a 32-bit loader is in use |
| Dropped entries for non-amd64 architectures | none apply | none |

Kept on purpose: `arch_prctl`, `modify_ldt` (LDT for 32-bit code), `personality` (limited values), `prctl` (any), `futex`, `clone` (namespace flags masked out), SysV `shm*`, `inotify_*`, `*xattr` (DOS attributes), `memfd_create`, `sched_set*`. `clone3` stays blocked (ENOSYS/EPERM without `CAP_SYS_ADMIN`), glibc falls back to `clone`.

Measure and tighten before trusting it. Procedure (untested):

1. Run each Wine step once under `--security-opt seccomp=unconfined` with `--cap-add SYS_PTRACE` as a throwaway root container with `strace -f -qq -c -o /tmp/s.txt wine ...` and collect the syscall names Wine and Xvfb really use.
2. Check each against `jq -r '.syscalls[0].names[]' seccomp-wine.json` plus the conditional entries. Anything used and missing is a profile bug; anything allowed but unused can be removed (this is the "tighten" step).
3. Run `winehq-tests.sh runc version boot cmd reg notepad` with `EXTRA="--security-opt seccomp=$PWD/deploy/detonation/seccomp-wine.json"`. A denied syscall appears as `EPERM` (default action `SCMP_ACT_ERRNO`, errno 1) in `strace`, or as a Wine `err:` line.
4. On the Vultr VM only: repeat with `--security-opt apparmor=docker-default` (Ubuntu applies it by default when AppArmor is on; the explicit flag makes the receipt say so).

#### What containment is lost versus gVisor

| Lost | Effect |
|---|---|
| **The gVisor kernel boundary.** Unknown Windows code runs as Linux syscalls against the **real host kernel**, behind only seccomp, dropped caps, `no-new-privileges`, read-only root, namespaces and cgroups | A Linux kernel exploit (reachable through any allowed syscall) escapes to the host. Under gVisor the same exploit hits the sentry's Go reimplementation, which is a smaller target. The SPEC 7.1 claim "gVisor runtime for every container" no longer holds for these jobs; the receipt must say `runc + seccomp-wine`. |
| **The `runsc --strace` trace** | No file/process/connect evidence from the sandbox kernel. The sample's container can no longer be audited from outside by the sentry. |
| In-sandbox process cap | Under runc, nproc is per host UID (above); use the cgroup pids limit. |

Evidence sources that replace the trace for Wine runs (all produced inside or beside the sample's container, so weaker than the gVisor trace):

| Replacement | Gives | Weakness |
|---|---|---|
| `WINEDEBUG=+loaddll,+process,+file` log (SPEC 6.6 already plans `+loaddll,+process`; capped at 4 MB) | DLLs loaded, child processes, file opens made through Wine | Written by the process tree being analysed; sample can kill Wine or flood the log. Only Windows-API level, not Linux syscalls |
| Registry diff of `system.reg` / `user.reg` against the seed | Run keys, services, proxy and browser settings | After-the-fact; the collect container runs after exit (SPEC 6.4), so tamper-resistant |
| File diff of the home volume | Created/changed/deleted/renamed files | Same as the Linux path; tamper-resistant |
| Host-side `strace -f -e trace=...` of the container's init pid, run by the controller | Closest equivalent of the sentry trace, on the host side | Needs `ptrace` rights on the host, slows Wine, and was **not** tested; it is a controller feature and a product decision |
| Screenshots (Xvfb) | What the program displayed | None new |

### B.6 Recommendation

1. **Next step (follow-up, new distro on `C:`):** build `Dockerfile.winehq` with 11.0 then 10.0 and run `winehq-tests.sh runsc ...` as in B.4. If `cmd /c echo hi` prints `hi` and `notepad` is running at +5 s, Wine under gVisor is viable: close SPEC open item 11 as option "Wine under runsc with these flags" and rerun AT-22 to AT-24 in the real image.
2. **If it still fails with `ARCH_SET_GS` or the SIGSEGV loop:** do not ship the runc fallback for the hackathon build. Keep the REPORT §9 recommendation (drop Wine step, emulate/static only). The runc route costs the project's central claim, and the profile above is unmeasured. If Wine coverage matters later, ship it on the stretch-goal second VM (SPEC 7.1), one throwaway VM per job, with `runc + seccomp-wine + apparmor` and the replacement evidence above.
3. Do not use `seccomp-wine.json` anywhere until B.5 steps 1 to 3 pass.

## Not done

- Part B live tests (filesystem failure, B.1).
- `--platform=kvm|ptrace`, `--num-network-channels`, systrap options for Part A (not needed once nproc worked).
- Thread test under nproc (`forkloop.py threads`): the run failed with the read-only filesystem. The "threads count" statement in A.2 rests on the source only.
- Shell-loop fork bomb (A.6 item 3), Chromium thread count (A.4), `pids.peak` for exactly 30 processes.
- Web search: this agent had no web search tool. The gVisor facts come from reading `google/gvisor` source on `raw.githubusercontent.com` (`master`, fetched 2026-10-08), not from the release notes.

## Cleanup

I created only containers named `do-inv-*` (each removed with `docker rm -f` by the scripts). `docker ps -a --filter name=do-inv-` at the end listed none; no `do-inv-` images or volumes exist. Left behind in the WSL distro (it is read-only, so they could not be removed): `/tmp/do-inv-bin/forkloop`, `/tmp/do-inv-*.out`, and the runsc log directories under `/var/log/runsc/` of my runs. Containers named by Docker (`elated_stonebraker` and others) belong to other work and were not touched.

## Files

- This file; `deploy/detonation/seccomp-wine.json` (untested).
- `tests/`: `forkloop.py`, `forkloop.c`, `pids-matrix.sh`, `pids-peak.sh`, `Dockerfile.winehq`, `winehq-tests.sh`, `make-seccomp-wine.mjs`.
