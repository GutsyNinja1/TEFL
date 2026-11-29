"""Slice a ChatGPT picture-card sheet (cards on white, white gaps) into square webp cards.
Usage: python3 art/slice.py sheet.png outdir name1,name2,... (row by row)"""
import sys, os
from PIL import Image
import numpy as np

def bands(prof):
    out, start = [], None
    for i, v in enumerate(list(prof) + [False]):
        if v and start is None: start = i
        if not v and start is not None:
            if i - start > 20: out.append((start, i))
            start = None
    return out

def main(sheet, outdir, names):
    im = Image.open(sheet).convert('RGB')
    a = np.asarray(im).astype(int)
    ink = a.min(axis=2) < 235
    cols = bands(ink.sum(0) > 3); rows = bands(ink.sum(1) > 3)
    assert len(cols) * len(rows) == len(names), (cols, rows, len(names))
    os.makedirs(outdir, exist_ok=True)
    k = 0
    for (y0, y1) in rows:
        for (x0, x1) in cols:
            cell = ink[y0:y1, x0:x1]
            ys, xs = np.nonzero(cell)
            bx0, bx1, by0, by1 = x0 + xs.min(), x0 + xs.max() + 1, y0 + ys.min(), y0 + ys.max() + 1
            crop = im.crop((bx0, by0, bx1, by1))
            side = int(max(crop.size) * 1.12)
            sq = Image.new('RGB', (side, side), 'white')
            sq.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))
            sq = sq.resize((512, 512), Image.LANCZOS)
            sq.save(os.path.join(outdir, names[k] + '.webp'), quality=88)
            k += 1
    print('wrote', k)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3].split(','))
