"""Unpacks a zip (7zz) or an email (python email) inside the container under the SPEC 5.3 caps, then lists the children.

Caps: at most --max-entries files, --max-bytes unpacked bytes, ratio <= 100:1 per entry. The first entry that breaks a cap stops
unpacking ("stopped" names the cap); the entries before it are kept. Each kept file becomes ~/Downloads/.unpacked/<item>/<n>.dat,
gzipped: neutral names keep archive entry names out of paths, and gzip keeps the file from looking like an executable or an
archive to the file diff (a PE, an ELF, a shebang script or a .zip added to the home volume reads as a second stage or a staged
archive). Each is listed with its original name, size and first bytes so the controller can type it. The depth cap (3) is the
controller's: it knows how deep each archive is.

identify.py and unwrap.py import this module for `store`, `destination` and `unpack_zip` (installers and self-extracting archives are read
with 7zz exactly like a zip).
"""
import base64
import email
import email.policy
import gzip
import os
import re
import shutil

from runnerlib import finish, parse_args, run

MAX_RATIO = 100
HEAD_BYTES = 32 * 1024
NAME_CHARS = 200
PASSWORD = "infected"
SEVENZIP = "/usr/local/bin/7zz"
UNPACKED = "/home/dana/Downloads/.unpacked"


def destination():
    path = f"{UNPACKED}/{int(os.environ.get('JOB_ITEM', '0'))}"
    shutil.rmtree(path, ignore_errors=True)
    os.makedirs(path)
    return path


def store(dest, index, name, data):
    """Writes `data` as <index>.dat (gzip) and returns its listing: original name, size, first bytes."""
    path = os.path.join(dest, f"{index}.dat")
    with gzip.open(path, "wb", compresslevel=1) as handle:
        handle.write(data)
    return {"index": index, "name": name[:NAME_CHARS], "size": len(data), "path": path, "head": base64.b64encode(data[:HEAD_BYTES]).decode("ascii")}


def seven_zip_listing(path):
    """`7zz l -slt` blocks as dicts, or None when 7zz cannot read the archive."""
    done = run([SEVENZIP, "l", "-slt", "-ba", "-scsUTF-8", f"-p{PASSWORD}", path], 20)
    if done["code"] not in (0, 1):
        return None
    blocks = [dict(line.split(" = ", 1) for line in block.splitlines() if " = " in line) for block in done["stdout"].split("\n\n")]
    return [block for block in blocks if block.get("Path")]


def unpack_zip(path, dest, max_entries, max_bytes):
    entries = seven_zip_listing(path)
    if entries is None:
        return {"format": "zip", "entries": [], "stopped": "error", "listed": 0}
    archive_size = max(os.path.getsize(path), 1)
    accepted, total, stopped = [], 0, None
    for entry in entries:
        mode = entry.get("Attributes", "").split(" ")[-1]
        if entry.get("Folder") == "+" or mode.startswith(("l", "d")):
            continue
        size, packed = int(entry.get("Size") or 0), int(entry.get("Packed Size") or 0)
        if len(accepted) >= max_entries:
            stopped = "entries"
        elif total + size > max_bytes:
            stopped = "bytes"
        elif size > MAX_RATIO * (packed if packed else archive_size):
            stopped = "ratio"
        if stopped:
            break
        accepted.append((entry["Path"], size, entry.get("Encrypted") == "+"))
        total += size
    children = []
    if accepted:
        raw = os.path.join(dest, "raw")
        names = os.path.join(dest, "names.txt")
        with open(names, "w", encoding="utf-8") as handle:
            handle.write("\n".join(name for name, _, _ in accepted))
        run([SEVENZIP, "x", "-y", "-bd", "-aoa", "-scsUTF-8", f"-p{PASSWORD}", f"-o{raw}", path, f"-i@{names}"], 25)
        os.remove(names)
        for name, size, encrypted in accepted:
            source = os.path.join(raw, name)
            if not os.path.realpath(source).startswith(raw + os.sep) or os.path.islink(source) or not os.path.isfile(source):
                stopped = stopped or ("encrypted" if encrypted else "error")
                continue
            if os.path.getsize(source) > size or os.path.getsize(source) > max_bytes:
                stopped = stopped or "bytes"
                os.remove(source)
                break
            with open(source, "rb") as handle:
                data = handle.read()
            os.remove(source)
            children.append(store(dest, len(children), name, data))
        shutil.rmtree(raw, ignore_errors=True)
    return {"format": "zip", "entries": children, "stopped": stopped, "listed": len(entries)}


def link_pairs(part):
    """(href, visible text) pairs of an HTML part, and bare URLs of a text part."""
    body = part.get_content()
    if part.get_content_type() == "text/html":
        return [(match.group(1), re.sub(r"<[^>]+>", "", match.group(2)).strip()) for match in re.finditer(r"<a\s[^>]*href=[\"']([^\"']+)[\"'][^>]*>(.*?)</a>", body, re.I | re.S)]
    return [(url, url) for url in re.findall(r"https?://[^\s<>\"']+", body)]


def unpack_eml(path, dest, max_entries, max_bytes):
    with open(path, "rb") as handle:
        message = email.message_from_binary_file(handle, policy=email.policy.default)
    children, links, total, stopped, seen = [], [], 0, None, 0
    for part in message.walk():
        if part.is_multipart():
            continue
        kind = part.get_content_type()
        if part.get_content_disposition() != "attachment" and kind in ("text/plain", "text/html") and not part.get_filename():
            links.extend(link_pairs(part)[:50])
            continue
        data = part.get_payload(decode=True) or b""
        seen += 1
        if len(children) >= max_entries:
            stopped = "entries"
        elif total + len(data) > max_bytes:
            stopped = "bytes"
        if stopped:
            break
        total += len(data)
        children.append(store(dest, len(children), part.get_filename() or f"part-{seen}", data))
    return {"format": "eml", "entries": children, "stopped": stopped, "listed": seen, "links": [{"href": href[:300], "text": text[:300]} for href, text in links[:50]]}


def main():
    args = parse_args(("ext", "max-entries", "max-bytes"))
    dest = destination()
    max_entries, max_bytes = int(args.max_entries or 50), int(args.max_bytes or 52428800)
    unpack = (unpack_eml if args.kind == "eml" else unpack_zip)(args.file, dest, max_entries, max_bytes)
    finish(args, unpack=unpack)


if __name__ == "__main__":
    main()
