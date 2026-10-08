// Builds deploy/detonation/seccomp-wine.json from Docker's default seccomp profile (investigation B, runc fallback).
// usage: curl -sLO https://raw.githubusercontent.com/moby/profiles/main/seccomp/default.json
//        node make-seccomp-wine.mjs default.json ../../../../deploy/detonation/seccomp-wine.json
// UNTESTED against Wine: every removal below is a candidate for "restore if a Wine built-in fails".
// Restore procedure and measurement: docs/evidence/gvisor-wsl/PIDS-AND-WINE.md section B.
import { readFileSync, writeFileSync } from "node:fs";

const [src, dst] = process.argv.slice(2);
const profile = JSON.parse(readFileSync(src, "utf8"));

// Removed from the unconditional allow list (entry 0), grouped by reason.
const removed = {
  "SysV message queues, semaphores and POSIX queues: Wine and Xvfb use neither (SysV shm stays for MIT-SHM)": [
    "msgctl", "msgget", "msgrcv", "msgsnd", "semctl", "semget", "semop", "semtimedop", "semtimedop_time64",
    "mq_getsetattr", "mq_notify", "mq_open", "mq_timedreceive", "mq_timedreceive_time64", "mq_timedsend",
    "mq_timedsend_time64", "mq_unlink", "ipc",
  ],
  "kernel AIO: Wine does its own async I/O": ["io_setup", "io_destroy", "io_submit", "io_cancel", "io_getevents", "io_pgetevents", "io_pgetevents_time64"],
  "pipe-splice family (Dirty Pipe class)": ["splice", "tee", "vmsplice"],
  "handle and pidfd primitives": ["name_to_handle_at", "pidfd_open", "pidfd_send_signal", "process_mrelease"],
  "nested sandboxing and filters: Wine installs none": ["landlock_add_rule", "landlock_create_ruleset", "landlock_restrict_self", "seccomp"],
  "identity changes: Wine never changes uid or gid": [
    "setuid", "setuid32", "setgid", "setgid32", "setreuid", "setreuid32", "setregid", "setregid32", "setresuid", "setresuid32",
    "setresgid", "setresgid32", "setfsuid", "setfsuid32", "setfsgid", "setfsgid32", "setgroups", "setgroups32", "capset",
    "chown", "chown32", "fchown", "fchown32", "fchownat", "lchown", "lchown32",
  ],
  "device nodes, clock adjustment, fanotify, protection keys, mount queries, secret memfd, 32-bit socketcall": [
    "mknod", "mknodat", "adjtimex", "clock_adjtime", "clock_adjtime64", "fanotify_mark", "pkey_alloc", "pkey_free", "pkey_mprotect",
    "listmount", "statmount", "memfd_secret", "socketcall",
  ],
};
const drop = new Set(Object.values(removed).flat());

const allow = profile.syscalls[0];
if (allow.action !== "SCMP_ACT_ALLOW" || allow.includes || allow.args) throw new Error("entry 0 is not the unconditional allow list");
allow.names = allow.names.filter((n) => !drop.has(n));

// ptrace and process_vm_* (entry 1, kernel >= 4.8): remove. Wine's wineserver only needs them for debugger and
// cross-process thread-context paths.
profile.syscalls = profile.syscalls.filter((e) => !(e.names.length === 3 && e.names.includes("ptrace") && !e.includes?.caps));

// socket(): Docker allows ~30 address families. Wine needs UNIX (X11, wineserver), INET/INET6 (Winsock, loopback only
// with --network none) and NETLINK (getifaddrs).
profile.syscalls = profile.syscalls.filter((e) => !(e.names.length === 1 && e.names[0] === "socket"));
for (const domain of [1, 2, 10, 16]) {
  profile.syscalls.push({ names: ["socket"], action: "SCMP_ACT_ALLOW", args: [{ index: 0, value: domain, op: "SCMP_CMP_EQ" }] });
}

// Native x86-64 syscall ABI only: no int 0x80 or x32 entry. New WoW64 runs 32-bit Windows code inside the 64-bit process.
profile.archMap = profile.archMap.filter((a) => a.architecture === "SCMP_ARCH_X86_64").map((a) => ({ architecture: a.architecture, subArchitectures: [] }));
profile.syscalls = profile.syscalls.filter((e) => !e.includes?.arches || e.includes.arches.includes("amd64"));

writeFileSync(dst, JSON.stringify(profile, null, 2) + "\n");
console.log(`allow list: ${allow.names.length} names (removed ${drop.size}); entries: ${profile.syscalls.length}`);
