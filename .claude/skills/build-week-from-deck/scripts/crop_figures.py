"""Crop figures from a slide deck PDF into the app's public/figures folder.

Usage (from the repo root):
  python3 .claude/skills/build-week-from-deck/scripts/crop_figures.py public/originals/week-08.pdf spec.json public/figures/week-08

spec.json is a list of crops; page is 1-based, box is [left, top, right, bottom] as fractions of the page:
  [{"page": 3, "name": "deck-01-terms", "box": [0.41, 0.21, 0.955, 0.945]}]

Renders each needed page with pdftoppm (default 220 dpi), crops, shrinks to at most 1300 px wide and saves an
optimized progressive JPEG (quality 80). Print the crops on a contact sheet (--sheet sheet.png) and look at it
before using them: slide layouts differ and a box often needs a second try.
"""
import argparse
import json
import os
import subprocess
import tempfile

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('pdf')
ap.add_argument('spec')
ap.add_argument('outdir')
ap.add_argument('--dpi', type=int, default=220)
ap.add_argument('--max-width', type=int, default=1300)
ap.add_argument('--sheet', help='optional contact sheet PNG with all crops, to review them')
args = ap.parse_args()

crops = json.load(open(args.spec))
os.makedirs(args.outdir, exist_ok=True)
pages = {}
with tempfile.TemporaryDirectory() as tmp:
    for page in sorted({c['page'] for c in crops}):
        prefix = os.path.join(tmp, f'p{page}')
        subprocess.run(['pdftoppm', '-r', str(args.dpi), '-png', '-f', str(page), '-l', str(page), '-singlefile', args.pdf, prefix], check=True)
        pages[page] = Image.open(prefix + '.png').convert('RGB')
    saved = []
    for c in crops:
        im = pages[c['page']]
        w, h = im.size
        l, t, r, b = c['box']
        out = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
        if out.width > args.max_width:
            out = out.resize((args.max_width, int(out.height * args.max_width / out.width)), Image.LANCZOS)
        path = os.path.join(args.outdir, c['name'] + '.jpg')
        out.save(path, quality=80, optimize=True, progressive=True)
        saved.append(out)
        print(f"{path}  {out.size[0]}x{out.size[1]}  {os.path.getsize(path) // 1024} KB")
    if args.sheet:
        thumbs = [s.resize((400, max(1, int(s.height * 400 / s.width)))) for s in saved]
        rows = [thumbs[i:i + 2] for i in range(0, len(thumbs), 2)]
        sheet = Image.new('RGB', (800, sum(max(t.height for t in r) for r in rows)), 'white')
        y = 0
        for r in rows:
            for i, t in enumerate(r):
                sheet.paste(t, (i * 400, y))
            y += max(t.height for t in r)
        sheet.save(args.sheet)
        print('contact sheet:', args.sheet)
