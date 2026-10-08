# Detonation evidence schema

The one input to the rule engine ([`backend/detonation/findings.mjs`](../../backend/detonation/findings.mjs), [SPEC §6.5](../SPEC.md#65-rule-engine-r-g3)). Every producer (syscall-trace parser, collector, emulator adapters, browser harness, static tools, identify step, limits reader, Wine registry diff) writes items in this shape. The engine never reads `detail` and never consults a model, so the verdict is a function of the structured fields only (AT-12).

## Item

```json
{"id": "ev-7", "source": "trace", "kind": "file-read", "detail": "read /home/dana/.aws/credentials", "at": "2026-01-01T00:00:07.000Z", "path": "/home/dana/.aws/credentials"}
```

| Field | Rule |
|---|---|
| `id` | Unique within the job (`ev-<n>`). Findings cite items by `id` |
| `source` | `trace` `diff` `emulator` `browser` `static` `limits` `registry` `wine` `identify` |
| `kind` | One of the kinds below. Rules match on `kind`, not `source`, so an emulator may emit `file-read` or `connect` exactly like the trace |
| `detail` | Human text for the report. **Never read by the engine** |
| `at` | ISO 8601 UTC. The list is sorted by `at`; order-dependent rules (clipboard swap, download then run) use list order |
| other fields | The structured fields of the kind. Unknown fields are ignored |

## Paths

Absolute. The engine maps `C:\Users\Dana\…` to `/home/dana/…` and `\` to `/`, so Wine and emulator paths match the Linux seed. System paths are `/bin`, `/etc`, `/usr` and `C:\Windows`.

## Kinds

### `trace` (gVisor syscall trace; the emulator may emit the same kinds)

| Kind | Fields | Used by |
|---|---|---|
| `file-read` | `path` | steal-credentials, steal-browser, steal-documents |
| `file-write` | `path` | steal-documents, persistence, traffic-redirect, browser-hijack |
| `unlink` | `path`, `self?` (true when it deletes the sample) | system-wipe, defence-tamper (`/var/log`), anti-analysis |
| `rmdir` | `path` | system-wipe |
| `rename` | `from`, `to` | persistence, traffic-redirect, browser-hijack (by `to`) |
| `execve` | `path`, `argv[]` | persistence, defence-tamper, destroy-files (backup or shadow-copy deletion), second-stage |
| `clone-eagain` | `count` (clone, clone3, fork or vfork calls that failed with errno 11 or 12), `created` (successful calls of the same family, threads included, before the first failure) | resource-hijack (`count` sum ≥ 100, or `count` ≥ 1 with `created` sum ≥ 100) |
| `connect` | `host`, `port`, `payloadPreview`, `download?` (true for a fetch such as HTTP GET) | exfil-attempt, remote-control, resource-hijack (mining pool), second-stage, unknown-hosts |
| `sendto` | `host`, `port`, `payloadPreview` | exfil-attempt, remote-control, resource-hijack, unknown-hosts |
| `mail-send` | `host`, `recipients` | spread (sum ≥ 5) |
| `listen` | `port` | remote-control |
| `setuid` | `uid` | privilege-escalation |
| `capability` | `name` | privilege-escalation |
| `sleep` | `seconds` | anti-analysis (sum ≥ 20) |

### `diff` (collector, after the sample stops)

Kinds `added`, `changed`, `deleted`, `renamed`.

| Field | Meaning |
|---|---|
| `path` | Path in the seed volume (the old path for `renamed`) |
| `to` | New path (`renamed` only) |
| `seeded` | True only if the path is in the seed manifest. Only seeded files count as user data |
| `entropyBefore`, `entropyAfter` | Bits per byte; `null` when absent (added has no before, deleted no after) |
| `sizeBefore`, `sizeAfter` | Bytes; `null` when absent. `changed` with `sizeAfter` 0 is a truncation |
| `executable?` | `added` only: the new file is an executable (second-stage) |
| `copyOfSample?` | `added` only: the new file has the sample's SHA-256 (spread) |

### `emulator` (Speakeasy, Qiling, box-js, ViperMonkey, capa adapters)

| Kind | Fields | Used by |
|---|---|---|
| `api-call` | `api`, `args` (object), `count?` (default 1) | steal-credentials (`CredEnumerate*`, `CredRead*`, `LsaRetrievePrivateData`, `MiniDumpWriteDump`, or `lsass` in `args`), keylog (`SetWindowsHookEx*` with `args.idHook` `WH_KEYBOARD`/`WH_KEYBOARD_LL`/2/13, or `GetAsyncKeyState` ≥ 10 calls), capture (`PrintWindow`, `waveIn*`, `capCreateCaptureWindow*`, `MFCreateDeviceSource`, `BitBlt`/`StretchBlt` with `args.screen` true), clipboard-swap (`GetClipboardData` then `SetClipboardData`), privilege-escalation (`NtLoadDriver`, `ZwLoadDriver`, `CreateService*` with a driver `args.type`), persistence (`CreateService*`), defence-tamper (`ClearEventLog*`, `EvtClearLog`, `SetFileAttributes*` with `args.hidden` true), injection (`WriteProcessMemory`/`NtWriteVirtualMemory` plus `CreateRemoteThread*`/`NtCreateThreadEx`/`RtlCreateUserThread`/`QueueUserAPC`), second-stage (`URLDownloadToFile*` then `CreateProcess*`/`WinExec`/`ShellExecute*`) |
| `key-added`, `key-changed`, `key-deleted` | `hive`, `key`, `value` (value name), `data` | as in `registry` below |
| `dll-hijack` | `dll`, `path` | injection (DLL search-order hijack) |
| `emulation-stopped` | `reason` | incomplete |

### `registry` (Wine `system.reg`/`user.reg` diff; the emulator emits the same kinds)

| Kind | Fields | Used by |
|---|---|---|
| `key-added`, `key-changed`, `key-deleted` | `hive` (`HKCU` `HKLM` `HKCR` `HKU`), `key`, `value`, `data` | persistence (Run/RunOnce/Winlogon/Services/TaskCache), privilege-escalation (UAC-bypass keys), traffic-redirect (proxy, DNS), browser-hijack (browser policies, start page), defence-tamper (Defender disable), other-harm (HKLM outside `Software\Wine`) |

### `browser` (Playwright harness)

| Kind | Fields | Used by |
|---|---|---|
| `form-submit` | `url`, `fields` (name to value), `typedCredential` (true when the harness typed the synthetic credential) | fake-login |
| `request-blocked` | `url`, `body` | exfil-attempt (canary), unknown-hosts |
| `download` | `url`, `filename` | second-stage (download then run) |
| `phishing-indicator` | `indicator` | phishing-unproven |

### `wine` (`WINEDEBUG` log and prefix checks)

| Kind | Fields | Used by |
|---|---|---|
| `registry-read` | `hive`, `key` | anti-analysis (`HKCU\Software\Wine`) |
| `api-call` | `api`, `args` | anti-analysis (`wine_get_version`) |
| `file-check` | `path` | anti-analysis (Wine-only file probe) |
| `execve` | `path`, `argv[]` | child processes started, as for trace |

### `static` (oletools, pdfid, LnkParse3, pefile, capa, YARA, signature checks)

All have `indicator` (or `technique` / `tool`) text. Static evidence adds Twilight signals only.

| Kind | Fields | Signal |
|---|---|---|
| `exploit-indicator` | `indicator` | `exploit-unproven` |
| `phishing-indicator` | `indicator` | `phishing-unproven` |
| `anti-analysis` | `technique` | `anti-analysis` |
| `adware-indicator` | `indicator` | `adware` |
| `admin-request` | `indicator` | `admin-request` |
| `system-survey` | `indicator` | `system-survey` |
| `hidden-command` | `tool`, `commandPreview` | `hidden-commands` |
| `obfuscation` | `technique` | `obfuscated` |
| `unsigned` | `reason` | `unsigned` (also from `identify`) |
| `suspicious` | `indicator` | `other-suspicious` |

### `identify`

| Kind | Fields | Signal |
|---|---|---|
| `type-mismatch` | `detectedType`, `claimedExtension` | `type-mismatch` |
| `unsigned` | `reason` | `unsigned` |
| `unsupported-type` | `detectedType` | `incomplete` |

### `limits` (Docker and gVisor)

| Kind | Fields | Effect |
|---|---|---|
| `oom` | none | `incomplete`; never `resource-hijack` |
| `time` | none | `incomplete`; never `resource-hijack` |
| `pids` | `crash?` (true when the runsc sandbox itself crashed on process creation: `createSysmsgThread: failed to get clone`) | Informational unless `crash` is true; then `resource-hijack`. Without a crash, `resource-hijack` needs `clone-eagain` as above |

## Rule to evidence map

| Finding | Evidence |
|---|---|
| `steal-credentials` | `file-read` of `.aws/credentials`, `.ssh/id_*`, `.env`, `.electrum/wallets/*`, `AppData/Roaming/Microsoft/Credentials/*`; emulator credential or LSASS `api-call` |
| `steal-browser` | `file-read` of `…/Default/Login Data` or `Cookies` |
| `steal-documents` | ≥ 3 distinct `file-read` of seed-manifest files under `Documents`, plus a `file-write` or `added` of an archive (`.zip .7z .rar .tar .gz .tgz .bz2 .xz`) or a file under `/tmp`, `/var/tmp`, `/dev/shm` |
| `keylog`, `capture`, `clipboard-swap` | emulator `api-call` as listed |
| `fake-login` | `form-submit` with `typedCredential` true, or a canary token in `fields` |
| `exfil-attempt` | a canary token in `connect`/`sendto` `payloadPreview`, or `request-blocked` `url`/`body` |
| `privilege-escalation` | UAC-bypass `key-added`/`key-changed`, driver `api-call`, `setuid`, `capability` |
| `persistence` | Run/service/task `key-*`, `CreateService*`, writes under cron, systemd, init.d, autostart or Startup folders, `/etc/passwd`, `/etc/shadow`, or `execve` of `schtasks /create`, `crontab`, `systemctl enable`, `sc create`, `useradd`, `adduser`, `net user /add` |
| `defence-tamper` | `execve` stopping or killing a security tool, `wevtutil cl`, `Clear-EventLog`, `Set-MpPreference`, `attrib +h`; `unlink` under `/var/log`; log-clearing or hidden-attribute `api-call`; Defender-disable `key-*` |
| `traffic-redirect` | writes to `hosts`, `resolv.conf`, `resolved.conf`; proxy or DNS `key-*` |
| `browser-hijack` | writes under browser `extensions/`, `Preferences`, `Secure Preferences`, `prefs.js`, `user.js`, `policies.json`; browser policy or start-page `key-*` |
| `remote-control` | ≥ 3 `connect` to one host and port; `listen`; ≥ 10 distinct hosts in `connect`/`sendto` |
| `injection` | emulator write-memory plus remote-thread `api-call`; `dll-hijack` |
| `second-stage` | `added` with `executable` followed by `execve` of that path; or a download (`connect` with `download`, `download`, download `api-call`) followed by `execve` or a run `api-call` |
| `resource-hijack` | `clone-eagain` with `count` sum ≥ 100 (a bomb that keeps retrying) or with `count` ≥ 1 and `created` sum ≥ 100 (the sandbox reached its process cap and the program stopped at the first error); a `limits` `pids` item with `crash` true; mining-pool text (`stratum+`, `mining.subscribe`, `mining.authorize`) in `connect`/`sendto` `payloadPreview` |
| `system-wipe` | `unlink` or `rmdir` on a system path |
| `encrypt` | ≥ 3 seeded `changed` with `entropyAfter` ≥ 7.5 or seeded `renamed` with a new extension; or an `added` ransom-note file (name contains ransom, decrypt, recover/restore your files, how to decrypt/recover/restore) |
| `destroy-files` | ≥ 3 seeded `deleted` or truncated (`changed` with `sizeAfter` 0); `execve` of `vssadmin`, `wbadmin`, `wmic shadowcopy`, `bcdedit` deletion forms |
| `spread` | ≥ 3 distinct `added` with `copyOfSample`; `mail-send` `recipients` sum ≥ 5 |
| `other-harm` | seeded honey file `changed`/`deleted`/`renamed` (Midnight); HKLM `key-*` outside `Software\Wine` (Abyss); other seeded `changed`/`deleted`/`renamed` (Trench); only items that no other finding used |

| Twilight signal | Evidence |
|---|---|
| `exploit-unproven` | `exploit-indicator` |
| `phishing-unproven` | `phishing-indicator` |
| `anti-analysis` | `anti-analysis`; wine `registry-read` of `HKCU\Software\Wine`; `api-call` `wine_get_version`; wine `file-check`; `sleep` sum ≥ 20 s; `unlink` with `self` or of `/in/sample` |
| `type-mismatch` | `type-mismatch` |
| `adware` | `adware-indicator` |
| `admin-request` | `admin-request` |
| `unknown-hosts` | `connect`, `sendto` to a non-loopback host; `request-blocked` |
| `system-survey` | `system-survey` |
| `hidden-commands` | `hidden-command` |
| `obfuscated` | `obfuscation` |
| `unsigned` | `unsigned` |
| `incomplete` | engine input `complete` false, inspect-only path, `limits` `oom`/`time`, `emulation-stopped`, `unsupported-type` |
| `other-suspicious` | `suspicious` |
