"""Office document: olevba (static), then LibreOffice headless with macros enabled for this profile (SPEC 6.6 "Run Office macros").

LibreOffice opens the document and converts it to PDF in /tmp/dt/out. The macro engine runs VBA it can run; calls it cannot
run fail inside LibreOffice and are not seen here. File effects of a macro land in the home volume and show in the file diff;
the syscall trace shows what the LibreOffice process (and any process a macro starts) did after it opened the document.
"""
import json
import os
import sys
import time

from runnerlib import finish, parse_args, run, tail

PROFILE = "/tmp/dt/lo"
OUTPUT = "/tmp/dt/out"
SOFFICE_SECONDS = 24
MAX_ANALYSIS = 60

# Macro security Low and VBA "Load" plus "Executable code" for Writer, Calc and Impress, in the profile this run uses.
XCU = """<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>0</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>false</value></prop></item>
<item oor:path="/org.openoffice.Office.Writer/Filter/Import/VBA"><prop oor:name="Load" oor:op="fuse"><value>true</value></prop><prop oor:name="Executable" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Filter/Import/VBA"><prop oor:name="Load" oor:op="fuse"><value>true</value></prop><prop oor:name="Executable" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Impress/Filter/Import/VBA"><prop oor:name="Load" oor:op="fuse"><value>true</value></prop><prop oor:name="Executable" oor:op="fuse"><value>true</value></prop></item>
</oor:items>
"""


def olevba(path):
    done = run([sys.executable, "-m", "oletools.olevba", "--json", "--no-deobfuscate", path], 20)
    text = done["stdout"]
    start = text.find("[")
    try:
        records = json.loads(text[start:]) if start >= 0 else []
    except ValueError:
        return {"ok": False, "error": tail(done["stderr"]) or "olevba output was not JSON"}
    analysis, macros, kind = [], 0, None
    for record in records:
        if not isinstance(record, dict) or "analysis" not in record and "macros" not in record:
            continue
        kind = kind or record.get("type")
        macros += len(record.get("macros") or [])
        for item in record.get("analysis") or []:
            analysis.append({key: str(item.get(key, ""))[:200] for key in ("type", "keyword", "description")})
    return {"ok": True, "type": kind, "macroCount": macros, "analysis": analysis[:MAX_ANALYSIS]}


def libreoffice(path):
    os.makedirs(f"{PROFILE}/user", exist_ok=True)
    os.makedirs(OUTPUT, exist_ok=True)
    with open(f"{PROFILE}/user/registrymodifications.xcu", "w", encoding="utf-8") as handle:
        handle.write(XCU)
    started = time.monotonic()
    done = run([
        "timeout", "-k", "2", str(SOFFICE_SECONDS), "soffice", "--headless", "--norestore", "--nologo", "--nodefault", "--nolockcheck",
        "--nofirststartwizard", f"-env:UserInstallation=file://{PROFILE}", "--convert-to", "pdf", "--outdir", OUTPUT, path,
    ], SOFFICE_SECONDS + 4)
    seconds = round(time.monotonic() - started, 1)
    converted = any(name.endswith(".pdf") for name in os.listdir(OUTPUT))
    return {
        "opened": converted, "exitCode": done["code"], "timedOut": done["timedOut"] or done["code"] in (124, 137),
        "seconds": seconds, "stderr": tail(done["stderr"]),
    }


def main():
    args = parse_args(("ext",))
    result = {"olevba": olevba(args.file), "libreoffice": libreoffice(args.file)}
    finish(args, office=result)


main()
