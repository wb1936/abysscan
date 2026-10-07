#!/bin/bash
# Detonation runner (docs/SPEC.md 6.6 "Run, for real"): copies /in/sample to ~/Downloads/sample.<ext>,
# runs it with the interpreter for JOB_KIND (argument 1, else env) and prints one JSON status line.
# The controller owns the 30 s wall clock and the container flags; this script only picks and runs.
set -u

kind="${1:-${JOB_KIND:-}}"
case "$kind" in
  py)   ext=py;  interpreter=(python3) ;;
  sh)   ext=sh;  interpreter=(bash) ;;
  node) ext=js;  interpreter=(node) ;;
  *)    printf '{"detonationRunner":1,"kind":"invalid","started":false}\n'; exit 64 ;;
esac

downloads="${HOME:-/home/dana}/Downloads"
target="$downloads/sample.$ext"

if [ ! -f /in/sample ] || ! cp /in/sample "$target" || ! chmod 0644 "$target"; then
  printf '{"detonationRunner":1,"kind":"%s","started":false}\n' "$kind"
  exit 65
fi

cd "$downloads" || exit 65
"${interpreter[@]}" "$target"
code=$?

printf '{"detonationRunner":1,"kind":"%s","started":true,"file":"Downloads/sample.%s","exitCode":%d}\n' "$kind" "$ext" "$code"
exit "$code"
