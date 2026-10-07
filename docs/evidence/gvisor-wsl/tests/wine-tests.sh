#!/bin/bash
# Wine-in-gVisor probes. Runs only Wine's own built-in programs (cmd, notepad); no other Windows binary.
# Run inside the WSL distro after building the image (see tests/Dockerfile.wine).
# usage: wine-tests.sh <runtime>     (runsc | runc)
set -u
RT="${1:-runsc}"
FLAGS="--read-only --cap-drop ALL --security-opt no-new-privileges:true --user 10001:10001 --pids-limit 128 --memory 512m --memory-swap 512m --cpus 1 --network none"
TMPFS="--tmpfs /tmp:rw,nosuid,nodev,size=64m --tmpfs /home/dana:rw,nosuid,nodev,exec,size=512m,uid=10001,gid=10001"
ENVV="-e HOME=/home/dana -e WINEPREFIX=/home/dana/.wine -e WINEDEBUG=-all -e WINEDLLOVERRIDES=mscoree,mshtml=,winemenubuilder.exe=d"
run() { # name timeout cmd...
  local name=$1 t=$2; shift 2
  echo "##### [$RT] $name"
  local s=$(date +%s.%N)
  timeout "$t" docker run --rm --runtime "$RT" $FLAGS $TMPFS $ENVV do-test-wine "$@" 2>&1 | head -c 3000
  echo "exit=${PIPESTATUS[0]} wall=$(echo "$(date +%s.%N) - $s" | bc)s"
}
run "wine --version" 60 wine --version
run "wine64 --version" 60 wine64 --version
run "prefix init + wine cmd /c echo hi" 300 sh -c 'xvfb-run -a wine cmd /c echo hi'
run "wine cmd /c echo hi (no X)" 300 sh -c 'wine cmd /c echo hi'
run "xvfb-run wine notepad (5 s, then kill)" 120 sh -c 'xvfb-run -a -s "-screen 0 1280x800x24" sh -c "wine notepad & sleep 5; echo wine procs:; ps -eo pid,comm | grep -iE \"wine|notepad\"; kill %1; wineserver -k; echo killed"'
