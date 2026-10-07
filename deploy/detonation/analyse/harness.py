"""Analysis harness (docs/SPEC.md section 8): runs the model-written /in/script.py with cwd /out.

The controller owns the 30 s cap and the container flags. The script's exit code is the container's exit code,
and its stderr passes through so the controller can send the last 4 KB back to the model.
"""
import os
import runpy
import sys

SCRIPT = "/in/script.py"

os.chdir("/out")
sys.argv = [SCRIPT]
runpy.run_path(SCRIPT, run_name="__main__")
