"""Shared helpers for the runner tools: argument parsing, bounded subprocesses and the final JSON status line."""
import argparse
import json
import subprocess
import sys

TAIL_CHARS = 400


def parse_args(extra=()):
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", required=True)
    parser.add_argument("--file", required=True)
    for name in extra:
        parser.add_argument(f"--{name}", default="")
    return parser.parse_args()


def run(command, timeout, **kwargs):
    """Runs `command`; returns {code, stdout, stderr, timedOut}. Never raises for a non-zero exit, a timeout or a missing binary."""
    try:
        done = subprocess.run(command, capture_output=True, timeout=timeout, text=True, errors="replace", **kwargs)
        return {"code": done.returncode, "stdout": done.stdout, "stderr": done.stderr, "timedOut": False}
    except subprocess.TimeoutExpired as error:
        out = error.stdout.decode("utf-8", "replace") if isinstance(error.stdout, bytes) else (error.stdout or "")
        return {"code": 124, "stdout": out, "stderr": "", "timedOut": True}
    except OSError as error:
        return {"code": 127, "stdout": "", "stderr": error.__class__.__name__, "timedOut": False}


def tail(text):
    return (text or "").strip()[-TAIL_CHARS:]


def finish(args, started=True, exit_code=0, **fields):
    """Prints the one status line the controller parses (the last line of stdout) and exits."""
    shown = args.file.removeprefix("/home/dana/").lstrip("/")
    status = {"detonationRunner": 1, "kind": args.kind, "started": started, "file": shown, "exitCode": exit_code, **fields}
    sys.stdout.write("\n" + json.dumps(status, separators=(",", ":")) + "\n")
    sys.stdout.flush()
    sys.exit(exit_code)
