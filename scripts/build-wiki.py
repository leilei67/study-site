# /// script
# requires-python = ">=3.11"
# dependencies = ["markdown"]
# ///
"""Build content/wiki.json from the module wiki in wiki/ (same page format as the OTIS unit wiki, Zola-style).

Usage: uv run scripts/build-wiki.py

wiki/_index.md            home page text
wiki/<S>/_index.md        a subject (title, extra.subject = "<S>")
wiki/<S>/<slug>.md        a module: extra.units lists its submodules (unit codes in content/units)
Links to other pages: [text](@/P/cses.md). Maths: $...$ and $$...$$.
"""
import json
import re
import sys
import tomllib
from html import escape
from pathlib import Path

import markdown

root = Path(__file__).resolve().parents[1]
src = root / "wiki"
units_dir = root / "content" / "units"


def front(path: Path) -> tuple[dict, str]:
    text = path.read_text(encoding="utf8")
    m = re.match(r"\+\+\+\n(.*?)\n\+\+\+\n?(.*)", text, re.S)
    return (tomllib.loads(m.group(1)), m.group(2)) if m else ({}, text)


def link(target: str) -> str:
    """Internal link @/P/cses.md#x -> /wiki/P/cses#x."""
    path, _, frag = target.partition("#")
    path = path.removeprefix("@/").removesuffix(".md")
    url = "/wiki" if path in ("_index", "") else "/wiki/" + path.removesuffix("/_index")
    if url != "/wiki" and not (src / (path + ".md")).exists():
        sys.exit(f"Broken wiki link: {target}")
    return url + (f"#{frag}" if frag else "")


def render(md: str) -> str:
    # Keep TeX away from Markdown, then hand it to the site's KaTeX as \( \) and \[ \].
    maths: list[str] = []

    def keep(m: re.Match) -> str:
        disp = m.group(1) is not None
        maths.append((r"\[%s\]" if disp else r"\(%s\)") % escape(m.group(1) if disp else m.group(2), quote=False))
        return f"\x00{len(maths) - 1}\x00"

    md = re.sub(r"\$\$(.+?)\$\$|(?<![\\$])\$([^$\n]+?)\$", keep, md, flags=re.S)
    md = re.sub(r"\]\((@/[^)\s]+)\)", lambda m: f"]({link(m.group(1))})", md)
    out = markdown.markdown(md, extensions=["extra", "sane_lists", "smarty"])
    # The site inserts this HTML as is: refuse anything that could run script.
    bad = re.search(r"<(script|iframe|object|embed|style|form)\b|\son\w+\s*=|javascript:", out, re.I)
    if bad:
        sys.exit(f"Refusing unsafe HTML in the wiki source: {bad.group(0)!r}")
    out = re.sub(r"\x00(\d+)\x00", lambda m: maths[int(m.group(1))], out)
    return re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noreferrer"', out)


def inline(text: str) -> str:
    return render(text).strip().removeprefix("<p>").removesuffix("</p>")


subjects, pages, seen = [], [], {}
for sub in sorted(d for d in src.iterdir() if (d / "_index.md").exists()):
    meta, _ = front(sub / "_index.md")
    subjects.append({"letter": sub.name, "name": meta["title"]})
    # Modules in course order: extra.weight, then title.
    files = [(front(p), p) for p in sub.glob("*.md") if p.name != "_index.md"]
    for (meta, body), p in sorted(files, key=lambda x: (x[0][0].get("extra", {}).get("weight", 99), x[0][0]["title"])):
        extra = meta.get("extra", {})
        units = extra.get("units", [])
        for code in units:
            if not (units_dir / f"{code}.json").exists():
                sys.exit(f"{p.relative_to(root)}: unknown unit {code}")
            if code in seen:
                sys.exit(f"{code} is in two modules: {seen[code]} and {p.stem}")
            seen[code] = p.stem
        pages.append({
            "slug": p.stem, "subject": sub.name, "title": meta["title"], "icon": extra.get("icon", "📘"),
            "classification": extra.get("classification", ""), "stub": bool(extra.get("stub")),
            "description": inline(extra.get("description", "")), "units": units, "html": render(body),
        })

_, home = front(src / "_index.md")
dest = root / "content" / "wiki.json"
out = {"home": render(home), "subjects": subjects, "pages": pages}
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print(f"{len(pages)} modules, {len(seen)} submodules -> {dest.relative_to(root)}")
