"""Review sheet: each image at 256 px plus its 128 px game-size version (magenta keyed, cropped, box-filtered,
upscaled x2), on the ocean's dark water colour. python review.py <out.png> <file> [<file> ...]"""
import sys
import numpy as np
from PIL import Image, ImageDraw


def keyed(path):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).copy()
    rgb = a[..., :3].astype(int)
    a[(rgb[..., 0] - rgb[..., 1] > 90) & (rgb[..., 2] - rgb[..., 1] > 90), 3] = 0
    return Image.fromarray(a)


def game(path, cell=128):
    im = keyed(path)
    box = im.getbbox()
    im = im.crop(box) if box else im
    s = (cell - 8) / max(im.size)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.BOX)
    im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
    c = Image.new('RGBA', (cell, cell))
    c.alpha_composite(im, ((cell - im.width) // 2, (cell - im.height) // 2))
    return c.resize((256, 256), Image.Resampling.NEAREST)


out, files = sys.argv[1], sys.argv[2:]
W, cols = 256, 4  # two images per row: full + game size each
rows = (len(files) + 1) // 2
sheet = Image.new('RGB', (cols * W, rows * (W + 22)), '#0d2333')
d = ImageDraw.Draw(sheet)
for k, f in enumerate(files):
    x, y = (k % 2) * 2 * W, (k // 2) * (W + 22)
    for i, tile in enumerate([keyed(f).resize((W, W), Image.Resampling.LANCZOS), game(f)]):
        bg = Image.new('RGBA', (W, W), '#0a1a2a' if 'eyes' in f else '#1d4a5e')
        bg.alpha_composite(tile)
        sheet.paste(bg.convert('RGB'), (x + i * W, y))
    alpha = np.asarray(Image.open(f).convert('RGBA'))[..., 3]
    d.text((x + 6, y + W + 4), f"{f.split('/')[-1]}  {Image.open(f).size[0]}px  transparent {(alpha < 16).mean():.0%}", fill='#f4d06a')
sheet.save(out)
