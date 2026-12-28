"""Make a problem unit from one content.py: CODE.json (hints and solutions for the site), CODE.pdf (the handout) and CODE-Key.pdf (the marking guide).

    python3 skills/uni-handouts/build.py .data/handouts/<course>/<version>             build and check
    python3 skills/uni-handouts/build.py .data/handouts/<course>/<version> --install   also put the unit on your site
    python3 skills/uni-handouts/build.py --update                                      after an update of the app, make all your units again

example/content.py shows every field. Needs Python 3.9 and TeX Live (lualatex and latexmk): brew install texlive

Your sheets and units stay in .data, which git ignores. This folder belongs to the app: an update replaces it, so keep nothing of yours here.
A content.py from an older version must still work. Give a new field a default, and never rename or remove one.

Text uses $..$, $$..$$, **bold**, *italic* and [[text|url]]. A new line starts a new paragraph. {{NAME}} is replaced by
SNIPPETS["NAME"] = (HTML, LaTeX, plain text), for a table or a picture that needs its own code in each.
"""
import argparse
import html
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # keep __pycache__ out of the app's folder
HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1]
OWN = SITE / ".data/units"
ORIGIN = "http://localhost:3100"
LETTERS = "abcdefghijklmnopqrstuvwxyz"


# ---------- what a content.py calls
def problem(code, label, title, topic, source, D, points, marks, refs, statement, hints, key, solution, rubric,
            required=False, sec="", credit="", gap="", check="", route="", fig=None, long=False, useful=False, minutes=None):
    """label: "1", "2" for the sheet's questions and "S1", "S2" for additions. refs: results in the notes, split by |.
    hints: (percent, label, hint, its answer). rubric: "First step 2, second step 3." must add up to marks.
    gap: what the sheet never asks for (additions only). route: a line above the problem. long: it may run over a page.
    fig: a picture for the solution, with fig.svg and fig.pdf beside content.py. minutes: not used. Sheets from before 2026-12-28 pass it."""
    return dict(code=code, label=label, title=title, topic=topic, source=source, D=D, points=points, marks=marks,
                refs=refs.split("|") if refs else [], statement=statement.strip(), hints=hints, key=key.strip(), solution=solution.strip(),
                rubric=rubric, required=required, sec=sec, credit=credit, gap=gap, check=check, route=route, fig=fig, long=long, useful=useful)


def walkthrough(code, title, source, statement, intro, steps, *, worked=False):
    """steps: (a small question, its full answer)."""
    return dict(code=code, title=title, source=source, statement=statement.strip(), intro=intro, steps=steps, worked=worked)


# ---------- one text, three outputs
class Text:
    def __init__(self, snippets):
        self.snippets = snippets

    def fill(self, s, which):
        return re.sub(r"\{\{(\w+)\}\}", lambda m: self.snippets[m[1]][which], s)

    def web(self, s):
        s = html.escape(s.strip(), quote=False)
        s = re.sub(r"\$\$(.*?)\$\$", lambda m: r"\[" + " ".join(m[1].split()) + r"\]", s, flags=re.S)
        s = re.sub(r"\$([^$]+)\$", lambda m: r"\(" + m[1] + r"\)", s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
        s = re.sub(r"\*([^*\n]+)\*", r"<i>\1</i>", s)
        s = re.sub(r"\[\[(.+?)\|(.+?)\]\]", r'<a href="\2" target="_blank" rel="noreferrer">\1</a>', s)
        s = re.sub(r"\s*\n\s*", "<br>", self.fill(s, 0))
        return s.replace(r"\]<br>", r"\]").replace(r"<br>\[", r"\[")

    def tex(self, s):
        s = re.sub(r"(?<!\\)%", r"\\%", s.strip())
        s = re.sub(r"\$\$(.*?)\$\$", lambda m: r"\[" + " ".join(m[1].split()) + r"\]", s, flags=re.S)
        s = self.fill(s, 1)
        s = re.sub(r"\*\*(.+?)\*\*", r"\\textbf{\1}", s)
        s = re.sub(r"\*([^*\n]+)\*", r"\\emph{\1}", s)
        s = re.sub(r"\[\[(.+?)\|(.+?)\]\]", r"\\href{\2}{\\color{archgreen}\1}", s)
        s = s.replace("“", "``").replace("”", "''").replace("–", "--")
        s = re.sub(r"\s*\n\s*", r"\\par\\noindent ", s)
        return s.replace(r"\par\noindent \[", r"\[").replace(r"\]\par\noindent ", r"\]")

    def plain(self, s):
        return re.sub(r"\[\[(.+?)\|(.+?)\]\]", r"\1 (\2)", self.fill(s, 2)).replace("*", "").strip()


def total(questions):
    return sum(q["points"] for q in questions)


def mistakes(U, examples, problems, original, extra):
    """Everything wrong with the content that a program can see. It cannot see whether the maths is right."""
    out = []
    def expect(ok, message):
        if not ok:
            out.append(message)
    ids = [U["code"]] + [e["code"] for e in examples] + [q["code"] for q in problems]
    for i in ids:
        expect(re.fullmatch(r"[A-Z0-9]{2,12}", i), f"{i}: a code is 2 to 12 capital letters and digits")
        expect(ids.count(i) == 1, f"{i}: used more than once")
    expect(U["chapterTitle"].startswith(U["sheet"] + " · "), f"chapterTitle must start with “{U['sheet']} · ”, or the site cannot link the unit to its sheet")
    expect([q["label"] for q in problems] == [str(n + 1) for n in range(len(original))] + [f"S{n + 1}" for n in range(len(extra))],
           "the labels must be 1, 2, 3… for the sheet's questions, then S1, S2… for the additions")
    red = total([q for q in problems if q["required"]])
    expect(U["target"][0] == red, f"the red problems add up to {red}, but the target is {U['target'][0]}")
    for q in extra:
        expect(q["gap"], f"{q['code']}: say in gap what the sheet never asks for")
    for q in problems:
        code, percents = q["code"], [h[0] for h in q["hints"]]
        expect(not q.get("useful") or (q in extra and not q["required"]), f"{code}: blue is for optional supplements only")
        expect(percents and percents[0] == 0 and percents == sorted(set(percents)) and percents[-1] < 100, f"{code}: hints start at 0% and rise, below 100%")
        expect(all(h[2].strip() and h[3].strip() for h in q["hints"]), f"{code}: every hint needs an answer")
        expect(sum(map(int, re.findall(r" (\d+)(?=[,.])", q["rubric"]))) == q["marks"], f"{code}: the rubric does not add up to {q['marks']} marks")
        if re.search(r"^\((?:a|i)\)", q["statement"], re.M):
            expect(all(h[1].startswith(("(", "All parts")) for h in q["hints"]), f"{code}: start each hint's label with its part, such as “(b) Key step”")
        for text in [q["statement"], q["solution"], q["key"], *(t for h in q["hints"] for t in h[2:4])]:
            expect(text.count("$") % 2 == 0, f"{code}: a $ is not closed in “{text[:60]}”")
        if q["fig"]:
            expect(all((U["dir"] / f"{q['fig']}.{kind}").exists() for kind in ("svg", "pdf")), f"{code}: {q['fig']}.svg and {q['fig']}.pdf are not beside content.py")
    return out


def for_site(t, U, examples, problems):
    web, plain = t.web, t.plain
    return dict(
        code=U["code"], mode="uni", book=U["course"], course=U["course"], title=U["title"], chapter=U.get("chapter"), chapterTitle=U["chapterTitle"],
        target=U["target"], total=total(problems), updated=U["updated"], hasPdf=True, reading=web(U["reading"]),
        topics=[dict(head=h, text=web(s)) for h, s in U["topics"]], recipe=web(U["recipe"]), warning=web(U["warning"]),
        examples=[dict(code=e["code"], n=n, title=e["title"], source=e["source"], statement=web(e["statement"]), fig=None, intro=web(e["intro"]),
                       steps=[web(ask) for ask, _ in e["steps"]], after="",
                       **({"worked": True} if e.get("worked") else {}),
                       solution=("<br><br>" if e.get("worked") else "<br>").join(
                           f"<b>Step {k}.</b> " + (web(ask) + " " if e.get("worked") else "") + web(answer)
                           for k, (ask, answer) in enumerate(e["steps"], 1)), solutionFig=None)
                  for n, e in enumerate(examples, 1)],
        problems=[dict(code=q["code"], n=int(q["label"]) if q["label"].isdigit() else q["label"], sec=q["sec"], title=q["title"], source=q["source"], link=None,
                       D=q["D"], points=q["points"], required=q["required"], statement=web(q["statement"]),
                       **({"useful": True} if q.get("useful") else {}),
                       hints=[dict(pct=p, kw=label, html=f"{web(hint)}<details><summary>Show answer</summary>{web(answer)}</details>") for p, label, hint, answer in q["hints"]],
                       key=web(q["key"]), insights=[], solution=web(q["solution"]) + "<br>" + web(f"**Marks** · {q['rubric']}"), solutionSource=q["credit"],
                       themes=[q["topic"]] + q["refs"], solutionFig=f"{q['fig']}.svg" if q["fig"] else None,
                       tutor=dict(statement=plain(q["statement"]), key=plain(q["key"]), solution=plain(q["solution"]),
                                  hints=[dict(pct=p, text=plain(f"{hint}\nAnswer: {answer}")) for p, _, hint, answer in q["hints"]]))
                  for q in problems])


def weight_command(q):
    if q["required"]:
        return "reqweight"
    return "usefulweight" if q.get("useful") else "weight"


def handout(t, U, examples, problems, original, extra):
    tex = t.tex
    walks, answers, asked = [], [], []
    for n, e in enumerate(examples, 1):
        worked = e.get("worked")
        box = "\\begin{example}[%s]\n%s\\end{example}" % (e["title"], tex(e["statement"]))
        heading = r"\walkhead[Worked solution]" if worked else r"\walkhead"
        items = "\n".join(r"\item " + tex(ask) + (" " + tex(answer) if worked else "") for ask, answer in e["steps"])
        if worked and n > 1:
            walks.append(r"\clearpage")
        walks.append("%s\n%s{%s} %s\\begin{walk}\n%s\n\\end{walk}" % (box, heading, e["code"], tex(e["intro"]), items))
        if worked:
            if n < len(examples):
                walks.append(r"\clearpage")
            continue
        answers.append("\\subsection{Solution 2.%d, %s}\n" % (n, e["title"]) + "\n\\par\\smallskip\\noindent ".join(
            r"\textbf{(%s)} %s" % (LETTERS[k], tex(answer)) for k, (_, answer) in enumerate(e["steps"])))
    for q in problems:
        if original and q is original[0]:
            asked.append(r"\subsection{Original %s}\noindent %s" % (U["sheet"], tex(U["origNote"])))
        if extra and q is extra[0]:
            asked.append(r"\clearpage\subsection{Supplementary practice}\noindent " + tex(U["suppNote"]))
        if q.get("newpage"):
            asked.append(r"\clearpage")
        lead = r"\par\medskip\noindent\alert{%s}\par\nobreak " % tex(q["route"]) if q["route"] else ""
        body = r"\probhead{%s}{\%s{%d}}{}{%s}{%s}\enspace " % (q["code"], weight_command(q), q["points"], q["label"], tex(q["topic"] if q in original else q["source"]))
        body += tex(q["statement"]) + r"\par\hfill{\small\color{gray}D%d \quad %d marks}" % (q["D"], q["marks"])
        asked.append(r"\Needspace{10\baselineskip}" + lead + body if q["long"] else
                     r"\begin{samepage}" + lead + body.replace(r"\par\noindent ", r"\par\nobreak\noindent ") + r"\end{samepage}")
    course = U.get("courseTitle", U["course"])
    rows = [["Walkthrough" if len(examples) == 1 else {2: "Two", 3: "Three"}.get(len(examples), str(len(examples))) + " walkthroughs", "Guided reasoning", "Unscored"],
            [f"Original {U['sheet']}", f"Problems 1--{len(original)}", r"\weight{%d}" % total(original)]]
    if len(answers) != len(examples):
        rows[0] = [f"{len(examples)} examples", f"{len(examples)-len(answers)} worked, {len(answers)} guided", "Unscored"]
    if extra:
        rows.append(["Supplementary practice", "S1" + (f"--S{len(extra)}" if len(extra) > 1 else ""), r"\weight{%d}" % total(extra)])
    values = dict(
        TITLE=U["title"], PDFTITLE=U["title"], SHORT=U.get("short", U["title"]), COURSE=course, CODE=f"{U['sheet']} / {U['code']}", UNIT=U["code"], UPDATED=U["updated"], BASE=ORIGIN,
        HEADER=r" \quad / \quad ".join(filter(None, [U.get("module"), course, U["sheet"]])), ROWS="\\\\\n".join(" & ".join(r) for r in rows), COVER=U["cover"], CREDITS=tex(U["credits"]),
        READING=tex(U["reading"]), TOPICS="\n".join(r"\item \alert{%s} %s" % (h, tex(s)) for h, s in U["topics"]), RECIPE=tex(U["recipe"]), WARNING=tex(U["warning"]),
        EXAMPLES="\n\n".join(walks), SOLUTIONS="\n\n".join(answers), PROBLEMS="\n\n".join(asked), T1=str(U["target"][0]), ORIGINAL=str(total(original)), TOTAL=str(total(problems)))
    page = (HERE / "latex/handout.tex").read_text(encoding="utf8").split("\n", 1)[1]  # without the line about the file itself
    page = re.sub(r"%%([A-Z0-9]+)%%", lambda m: values[m[1]], page)
    return page


def marking_guide(t, U, problems, page):
    tex, code = t.tex, U["code"]
    start = page.split(r"\begin{document}")[0]
    start = re.sub(r"\\title\{.*\}", lambda _: r"\title{%s \textperiodcentered\ Worked solutions}" % code, start)
    start = re.sub(r"pdftitle=\{.*?\}", lambda _: "pdftitle={%s solutions}" % code, start)
    out = [start, r"\begin{document}", r"\noindent{\LARGE\bfseries %s \textperiodcentered\ Marking guide}\par\smallskip\noindent %s\par" % (code, tex(U["keyNote"]))]
    groups = U.get("keyGroups") or [(sec, [q["label"] for q in problems if q["sec"] == sec]) for sec in dict.fromkeys(q["sec"] for q in problems)]
    for heading, labels in groups:
        group = [q for q in problems if q["label"] in labels]
        out.append(r"\Needspace{%d\baselineskip}\section{%s}" % (27 if group[0]["fig"] else 15, heading))
        for q in group:
            out.append(r"\par\bigskip\Needspace{%d\baselineskip}\noindent\margincode{%s}\textbf{\color{MidnightBlue}Problem %s. %s}\hfill \%s{%d} \enspace %d marks\par" % (
                20 if q["fig"] else 5, q["code"], q["label"], tex(q["title"]), weight_command(q), q["points"], q["marks"]))
            out.append(r"\noindent\emph{%s}\par\smallskip" % tex(q["key"]))
            if q["fig"]:
                out.append(r"\begin{center}\includegraphics[width=.96\textwidth]{%s.pdf}\end{center}" % q["fig"])
            out.append(r"\noindent " + tex(q["solution"]))
            out.append(r"\par\smallskip\noindent{\small\textcolor{ForestGreen!70!black}{\textbf{Marks.} %s}}\par" % tex(q["rubric"]))
    return "\n".join([*out, r"\end{document}"])


def typeset(folder, names):
    if not shutil.which("latexmk") or not shutil.which("lualatex"):
        sys.exit("LaTeX is not installed. Run: brew install texlive")
    env = {**os.environ, "TEXINPUTS": f"{HERE / 'latex'}{os.pathsep}{os.environ.get('TEXINPUTS', '')}"}
    for name in names:
        run = subprocess.run(["latexmk", "-lualatex", "-interaction=nonstopmode", "-halt-on-error", f"{name}.tex"], cwd=folder, env=env, capture_output=True, text=True, errors="replace")
        log = folder / f"{name}.log"
        lines = log.read_text(errors="replace").splitlines() if log.exists() else run.stdout.splitlines()[-12:]
        if run.returncode:
            at = next((n for n, line in enumerate(lines) if line.startswith("!")), max(0, len(lines) - 12))
            sys.exit(f"LaTeX stopped in {name}.tex:\n" + "\n".join(lines[at:at + 12]))
        for line in lines:
            if re.match(r"Overfull|Missing character|LaTeX Warning: .*undefined", line):
                print(f"Look at {name}.pdf: {line}")
        subprocess.run(["latexmk", "-c", f"{name}.tex"], cwd=folder, env=env, capture_output=True)
        print(f"Made {folder / name}.pdf")


def codes_in(unit):
    return [p["code"] for part in ("examples", "problems", "archivedExamples", "archivedProblems") for p in unit.get(part, [])]


def ready(unit, target):
    """Stops if another unit uses one of the codes. Keeps the page of a problem that is no longer in the unit, so that work on it is not lost."""
    for file in sorted([*(SITE / "content/units").glob("*.json"), *OWN.glob("*.json")]):
        if file.stem != unit["code"]:
            taken = set(codes_in(unit)) & set(codes_in(json.loads(file.read_text(encoding="utf8"))))
            if taken:
                sys.exit(f"Unit {file.stem} already uses {', '.join(sorted(taken))}. Choose other codes.")
    if target.exists():
        before = json.loads(target.read_text(encoding="utf8"))
        for part, archive in (("problems", "archivedProblems"), ("examples", "archivedExamples")):
            now = codes_in(unit)
            gone = [p for p in before.get(archive, []) + before[part] if p["code"] not in now]
            if gone:
                unit[archive] = gone


def install(folder, unit):
    """Puts the unit in .data/units, where the site finds it and an update of the app cannot touch it."""
    code = unit["code"]
    OWN.mkdir(parents=True, exist_ok=True)
    ready(unit, OWN / f"{code}.json")
    for p in unit["problems"]:
        if p["solutionFig"]:  # the unit's code in front, so that it is never mistaken for a diagram of the app's own
            shutil.copyfile(folder / p["solutionFig"], OWN / f"{code}-{p['solutionFig']}")
            p["solutionFig"] = f"{code}-{p['solutionFig']}"
    if (folder / f"unit-{code}.svg").exists():
        shutil.copyfile(folder / f"unit-{code}.svg", OWN / f"{code}.svg")
    else:
        (OWN / f"{code}.svg").write_text(f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" rx="24" fill="#1f2333"/>
<text x="200" y="225" fill="#fff" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="{min(110, 520 // len(code))}" text-anchor="middle">{code}</text></svg>""", encoding="utf8")
    shutil.copyfile(folder / f"{code}.pdf", OWN / f"{code}.pdf")
    made_from = folder.relative_to(SITE).as_posix() if folder.is_relative_to(SITE) else str(folder)
    (OWN / f"{code}.json").write_text(json.dumps({**unit, "madeFrom": made_from}, ensure_ascii=False, indent=1), encoding="utf8")
    print(f"On the site: {ORIGIN}/unit/{code}")


def covers():
    if not shutil.which("uv"):
        return print("No cover pictures, because uv is not installed. Run: brew install uv")
    run = subprocess.run(["uv", "run", "--quiet", str(SITE / "scripts/make-covers.py"), str(OWN)], capture_output=True, text=True)
    if run.returncode:
        print("The cover pictures were not made. The handouts work without them. To see why, run: uv run scripts/make-covers.py .data/units")


def publish(folder, unit):
    """Adds the unit to the app itself, for everyone who downloads it. No other unit is changed."""
    content, code = SITE / "content", unit["code"]
    target = content / "units" / f"{code}.json"
    ready(unit, target)
    index = content / "index.json"
    text = index.read_text(encoding="utf8")
    books = json.loads(text)["books"]
    row = dict(code=code, mode="uni", title=unit["title"], target=unit["target"], total=unit["total"], problems=len(unit["problems"]), required=sum(p["required"] for p in unit["problems"]))
    chapter = dict(number=unit["chapter"], title=unit["chapterTitle"], units=[row])
    book = next((b for b in books if b["title"] == unit["book"]), None)
    if not book:
        book = dict(title=unit["book"], chapters=[])
        books.insert(1 + max((n for n, b in enumerate(books) if any(u.get("mode") == "uni" for c in b["chapters"] for u in c["units"])), default=-1), book)
    at = next((n for n, c in enumerate(book["chapters"]) if [u["code"] for u in c["units"]] == [code]), None)
    if at is None:
        book["chapters"].append(chapter)
    else:
        book["chapters"][at] = chapter
    target.write_text(json.dumps(unit, ensure_ascii=False, indent=1), encoding="utf8")
    shutil.copyfile(folder / f"{code}.pdf", content / "pdfs" / f"{code}.pdf")
    for p in unit["problems"]:
        if p["solutionFig"]:
            shutil.copyfile(folder / p["solutionFig"], SITE / "public/figs" / p["solutionFig"])
    index.write_text(json.dumps({"books": books}, ensure_ascii=False, indent=1) + ("\n" if text.endswith("\n") else ""), encoding="utf8")
    print(f"""In the app: {ORIGIN}/unit/{code}
Still to do, as ARCH.md says: draw public/figs/unit-{code}.svg, add {code} to its page in wiki/, then run
  uv run scripts/build-wiki.py
  uv run scripts/make-covers.py
  npm test""")
    if (OWN / f"{code}.json").exists():
        print(f"Your own copy still comes first. To see the app's, remove the files of {code} from .data/units.")


def make(folder, check=False):
    """Builds the unit in one folder and returns it."""
    spec = importlib.util.spec_from_file_location("content", folder / "content.py")
    content = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(content)
    U, examples, problems = {**content.UNIT, "dir": folder}, content.EXAMPLES, content.PROBLEMS
    original = [q for q in problems if not q["label"].startswith("S")]
    extra = [q for q in problems if q["label"].startswith("S")]
    for q in problems:
        q["sec"] = q["sec"] or (f"Original {U['sheet']}" if q in original else "Supplementary practice")
    wrong = mistakes(U, examples, problems, original, extra)
    if wrong:
        sys.exit(f"Fix these in {folder / 'content.py'}:\n- " + "\n- ".join(wrong))
    t, code = Text(getattr(content, "SNIPPETS", {})), U["code"]
    unit, page = for_site(t, U, examples, problems), handout(t, U, examples, problems, original, extra)
    print(f"{code}: {len(original)} questions from the sheet ({total(original)}♠), {len(extra)} added ({total(extra)}♠), red target {U['target'][0]}♠")
    if not check:
        (folder / f"{code}.json").write_text(json.dumps(unit, ensure_ascii=False, indent=1), encoding="utf8")
        (folder / f"{code}.tex").write_text(page, encoding="utf8")
        (folder / f"{code}-Key.tex").write_text(marking_guide(t, U, problems, page), encoding="utf8")
        typeset(folder, [code, f"{code}-Key"])
    return unit


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("folder", type=Path, nargs="?", help="the folder with content.py; everything is written there")
    how = args.add_mutually_exclusive_group()
    how.add_argument("--check", action="store_true", help="only look for mistakes in content.py")
    how.add_argument("--install", action="store_true", help="also put the unit on your site, in .data/units")
    how.add_argument("--update", action="store_true", help="make every unit in .data/units again, with the current template")
    how.add_argument("--publish", action="store_true", help="put the unit in the app itself, for its next version")
    given = args.parse_args()
    if given.update:
        for file in sorted(OWN.glob("*.json")):
            made_from = json.loads(file.read_text(encoding="utf8")).get("madeFrom")
            if not made_from:
                print(f"{file.stem} stays as it is, because it came from the sheets website")
                continue
            folder = SITE / made_from
            if (folder / "content.py").exists():
                install(folder, make(folder))
            else:
                print(f"{file.stem} stays as it is, because {folder / 'content.py'} is not there")
        return covers()
    if not given.folder:
        args.error("name the folder with content.py")
    folder = given.folder.resolve()
    unit = make(folder, given.check)
    if given.install:
        install(folder, unit)
        covers()
    if given.publish:
        publish(folder, unit)


if __name__ == "__main__":
    main()
