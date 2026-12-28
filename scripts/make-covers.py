# /// script
# requires-python = ">=3.11"
# dependencies = ["pymupdf", "resvg-py"]
# ///
"""Make public/covers/<CODE>.png, the picture of each handout on its unit page, from content/pdfs/<CODE>.pdf.

Usage: uv run scripts/make-covers.py               (export_site.py also runs it after every export)
       uv run scripts/make-covers.py .data/units   for the units made on this Mac (build.py --install runs it)

The cover is the handout's first page. If most of that page is empty, as on a title page, the unit's picture
(as chosen by unitThumb in src/lib/content.ts) is drawn in the empty part.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf
import resvg_py  # MuPDF itself draws SVG gradients black

root = Path(__file__).resolve().parents[1]
own = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None  # .data/units, where one folder has every file of the units made on this Mac
units, pdfs, figs, out = [own] * 4 if own else [root / "content" / "units", root / "content" / "pdfs", root / "public" / "figs", root / "public" / "covers"]
WIDTH = 480  # pixels: twice the size shown on the page


def picture(code: str) -> Path | None:
    drawn = figs / (f"{code}.svg" if own else f"unit-{code}.svg")
    if drawn.exists():
        return drawn
    unit = json.loads((units / f"{code}.json").read_text(encoding="utf8"))
    if unit["examples"] and unit["examples"][0]["fig"]:
        return figs / unit["examples"][0]["fig"]
    for p in unit["problems"]:
        if p["hints"] and (m := re.search(r'src="/figs/(fig-[0-9a-f]{16}\.svg)"', p["hints"][0]["html"])):
            return figs / m[1]
    return None


def empty_part(page: pymupdf.Page) -> pymupdf.Rect:
    """The tallest band of the page with nothing printed in it, between the side margins."""
    pix = page.get_pixmap(colorspace=pymupdf.csGRAY)
    inked = [y for y in range(pix.height) if min(pix.samples[y * pix.stride:y * pix.stride + pix.width]) < 250]
    top, bottom = max(zip(inked, inked[1:]), key=lambda gap: gap[1] - gap[0], default=(0, 0))
    w = page.rect.width
    return pymupdf.Rect(w * .2, top, w * .8, bottom)


out.mkdir(parents=True, exist_ok=True)
made = set()
for pdf in sorted(pdfs.glob("*.pdf")):
    doc = pymupdf.open(pdf)
    page = doc[0]
    space, fig = empty_part(page), picture(pdf.stem)
    if fig and space.height > page.rect.height * .35:
        art = bytes(resvg_py.svg_to_bytes(svg_path=str(fig), width=WIDTH))
        pad = space.height * .15
        page.insert_image(space + (0, pad, 0, -pad), stream=art)
    zoom = WIDTH / page.rect.width
    page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).save(out / f"{pdf.stem}.png")
    made.add(f"{pdf.stem}.png")
for old in out.glob("*.png"):
    if not own and old.name not in made:
        old.unlink()
print(f"{len(made)} covers in {out}")
