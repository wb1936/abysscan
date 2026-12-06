"""The giant clam the ocean-show octopus seals files in (ui/job/ocean-show.mjs), drawn in code.

14 frames in 128 px cells: frame 0 wide open, frame 7 shut, frames 8-13 opening again (the show plays 0-7 and back).
Front three-quarter view, hinge at the back. Shut, the two fluted cream valves meet in an interlocking zigzag seam and
no mantle shows; opening, the upper valve tips back, the seam parts and the blue-violet mantle with teal spots swells
between the lips around a dark gape. Drawn on a 64 px grid and doubled, so the show (which draws the cell at 64 px)
shows every pixel as designed. Colours: the palette of the RetroDiffusion clam it replaces.

Also writes ui/abyss/pixel/creatures/giant-clam.json: per frame, the lip of the upper valve (where an arm hooks it)
and the gape (where things go in), in 128 px cell coordinates, and the provenance entry.

  python tools/build-giant-clam.py
  python tools/build-pixel-normals.py
"""
import datetime
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'ui/abyss/pixel/creatures/giant-clam-spritesheet.png'
ANCHORS = ROOT / 'ui/abyss/pixel/creatures/giant-clam.json'
G, FRAMES = 64, 14
CX, CY, RX = 32.0, 37.0, 27.5          # shell centre and half-width on the 64 px grid
PERIOD = 11.0                          # zigzag fold width along the margin

SHELL = ['#f1efcf', '#e0e2bf', '#d5ceac', '#c6c09a', '#b5a383', '#a79684', '#927b66']  # light to dark
INSIDE = ['#f1efcf', '#d5ceac', '#a36cae']  # pearly inner face of the upper valve, light to dark
MANTLE = {'dark': '#353a5d', 'mid': '#614980', 'light': '#6d5c95', 'rim': '#a36cae', 'spot': '#46cde1', 'spot2': '#3ca4bb'}
GAPE = ['#080806', '#0f264a']


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def zig(x):
    """Triangle wave in [-1, 1]: the interlocking folds of the margin."""
    p = ((x - CX) / PERIOD + 0.5) % 1.0
    return abs(p * 2 - 1) * 2 - 1


def shade(level, palette):
    return palette[int(min(len(palette) - 1, max(0, round(level * (len(palette) - 1)))))]


def frame(o):
    """o: how open, 0 shut to 1 wide open. Returns a 64 px RGBA image."""
    img = np.zeros((G, G, 4), np.uint8)
    put = lambda x, y, colour: img.__setitem__((y, x), (*rgb(colour), 255))
    for x in range(G):
        t = (x + 0.5 - CX) / RX
        if abs(t) >= 1:
            continue
        bell = math.sqrt(1 - t * t)
        scallop = 1.0 + math.cos(2 * math.pi * (x + 0.5 - CX) / PERIOD)  # the fluted rim: one rounded lobe per fold
        seam = CY + 2.4 * zig(x + 0.5) + 3.0 * bell          # lower valve margin: the front dips toward the viewer
        bottom = CY + 14.0 * bell ** 0.9 + 1.0 + scallop * bell   # underside of the lower valve
        lift = 15.0 * o * bell ** 0.6                        # how far the upper margin has risen here
        margin = seam - lift                                 # upper valve margin (folds stay in step with the lower)
        top = CY - 14.5 * bell ** 0.8 - 6.0 * o * bell - 2.0 - scallop * bell  # back of the upper valve, tipping up as it opens
        band = 3.2 * o * bell                                # pearly inner face seen under the raised upper valve
        lip = min(4.6, 0.6 + 9.0 * o) * bell                  # each mantle lip
        for y in range(G):
            yc = y + 0.5
            if yc < top or yc > bottom:
                continue
            if yc >= seam:  # lower valve, outer face: ribs converge on the umbo below
                u = (yc - seam) / max(bottom - seam, 1)
                a = math.atan2(x + 0.5 - CX, (bottom + 9) - yc)
                rib = math.cos(a * math.pi * RX / PERIOD / 1.05)
                level = 0.3 + 0.5 * u + 0.18 * (1 - rib) + 0.2 * t
                if (yc - seam) % 4.2 < 0.9 and u > 0.25:
                    level += 0.18  # growth lines
                put(x, y, shade(level, SHELL))
            elif yc < margin:  # upper valve, outer face: ribs converge on the hinge behind
                u = (margin - yc) / max(margin - top, 1)
                a = math.atan2(x + 0.5 - CX, yc - (top - 7))
                rib = math.cos(a * math.pi * RX / PERIOD / 1.05)
                level = 0.2 + 0.38 * u ** 1.6 + 0.2 * (1 - rib) + 0.2 * t + 0.25 * o * (1 - u) - 0.12 * math.exp(-((u - 0.45) / 0.12) ** 2)
                if (margin - yc) % 4.6 < 0.9 and u < 0.8:
                    level += 0.15
                put(x, y, shade(level, SHELL))
            elif yc < margin + band:  # inner face of the upper valve
                put(x, y, shade((yc - margin) / max(band, 1) * 0.9 + 0.1 * (1 - zig(x + 0.5)), INSIDE))
            else:  # between the lips: mantle and the dark gape
                upper, lower = margin + band, seam
                if yc < upper + lip or yc > lower - lip:
                    edge = yc < upper + 1 or yc > lower - 1
                    spot = (x * 7 + y * 13) % 11 == 0 or (x * 5 + y * 3) % 17 == 0
                    put(x, y, MANTLE['rim'] if edge else MANTLE['spot'] if spot else MANTLE['spot2'] if (x + y) % 9 == 0 else
                        MANTLE['light'] if yc < upper + lip else MANTLE['mid'])
                else:
                    depth = min(yc - (upper + lip), (lower - lip) - yc)
                    put(x, y, GAPE[0] if abs(t) < 0.7 and depth > 1.5 else GAPE[1] if abs(t) < 0.8 else MANTLE['dark'])
    # Seam line where the valves meet (shut and nearly shut). No outline round the shell: the ocean's other sprites have none.
    alpha = img[..., 3] > 0
    out = img.copy()
    if o < 0.08:
        for x in range(G):
            t = (x + 0.5 - CX) / RX
            if abs(t) < 0.97:
                y = int(CY + 2.4 * zig(x + 0.5) + 3.0 * math.sqrt(1 - t * t))
                if 0 <= y < G and alpha[y, x]:
                    out[y, x] = (*rgb(SHELL[-1]), 255)
    return out


def anchors(o):
    """Upper valve lip (centre front) and the gape, on the 128 px cell."""
    seam = CY + 2.4 * zig(CX) + 3.0
    margin = seam - 15.0 * o
    return {'lip': [CX * 2, round(margin * 2, 1)], 'gape': [CX * 2, round((margin + 3.2 * o + seam) * 2 / 2 + 1, 1)]}


def openness(f):
    return 1 - f / 7 if f <= 7 else (f - 7) / 7


def main():
    sheet = Image.new('RGBA', (128 * FRAMES, 128))
    for f in range(FRAMES):
        sheet.alpha_composite(Image.fromarray(frame(openness(f)), 'RGBA').resize((128, 128), Image.Resampling.NEAREST), (f * 128, 0))
    sheet.save(OUT)
    ANCHORS.write_text(json.dumps({'cell': 128, 'frames': FRAMES, 'anchors': [anchors(openness(f)) for f in range(FRAMES)]}, indent=1) + '\n', encoding='utf-8')
    prov_path = ROOT / 'ui/abyss/pixel/provenance.json'
    prov = json.loads(prov_path.read_text(encoding='utf-8'))
    entry = {
        'output': OUT.relative_to(ROOT).as_posix(),
        'output_sha256': hashlib.sha256(OUT.read_bytes()).hexdigest(),
        'source': 'tools/build-giant-clam.py',
        'model': 'drawn in code (no image generator)',
        'transform': '14 frames, open to shut and back; 64 px design doubled into 128 px cells; palette of the earlier RetroDiffusion clam',
        'licence': 'project code output',
        'date': datetime.date.today().isoformat(),
    }
    prov['files'] = [f for f in prov['files'] if f['output'] != entry['output']] + [entry]
    prov_path.write_text(json.dumps(prov, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'wrote {OUT.relative_to(ROOT).as_posix()} and {ANCHORS.relative_to(ROOT).as_posix()}')


if __name__ == '__main__':
    main()
