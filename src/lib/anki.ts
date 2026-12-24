import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import AnkiExport from "anki-apkg-export";
import type { Problem, Unit } from "./content";

// One note per problem in the review bank. Note ids are stable (student + problem), so downloading the deck
// again updates existing cards in Anki instead of duplicating them. Anki renders \( \) and \[ \] with MathJax.
const CSS = `.card{font-family:-apple-system,system-ui,sans-serif;font-size:18px;line-height:1.5;text-align:left;color:#1f2328;background:#fff;max-width:760px;margin:0 auto;padding:8px}
.nightMode .card,.night_mode .card{color:#e6e6e6;background:#1e1e1e}
.meta{color:#6b7280;font-size:14px;margin-bottom:8px}.req{color:#c92a2a;font-weight:700}
img.fig{display:block;max-width:100%;width:28rem;margin:8px auto;background:#fff;border-radius:6px}
details{margin:6px 0}summary{cursor:pointer;color:#2f6f9f;font-weight:600}
.key{background:#eef4fa;border:1px solid #c9dced;border-radius:8px;padding:8px 12px;margin:10px 0}
.nightMode .key,.night_mode .key{background:#1f2f3d;border-color:#35526b}
h4{margin:14px 0 4px}`;

const FRONT = `<div class="meta">{{Chapter}} · {{Code}} · {{Source}}</div><b>{{Title}}</b><div>{{Statement}}</div>{{#Hints}}<div>{{Hints}}</div>{{/Hints}}`;
const BACK = `{{FrontSide}}<hr id="answer">{{Diagram}}<div class="key"><b>Key idea.</b> {{KeyIdea}}</div>{{#Insights}}<h4>Outline</h4>{{Insights}}{{/Insights}}<h4>Full solution</h4>{{Solution}}`;

const FIG = /<img class="fig" src="\/figs\/(fig-[0-9a-f]{16}\.svg)" alt="diagram">/g;

export const deckFor = (u: Unit) => `Problem bank::${u.book}::Ch ${u.chapter ?? "?"} ${u.chapterTitle}`;

export async function buildDeck(studentId: number, items: { unit: Unit; problem: Problem }[]) {
  const apkg = await AnkiExport.create("Problem bank");
  try {
    const modelId = apkg.addModel({
      id: 1735100000002, name: "Olympiad problem (review)", css: CSS,
      fields: ["Code", "Chapter", "Title", "Source", "Statement", "Hints", "Diagram", "KeyIdea", "Insights", "Solution"],
      sortField: "Code",
      templates: [{ name: "Problem", questionFormat: FRONT, answerFormat: BACK, requiredFields: ["Statement"] }],
    });
    const figs = new Set<string>();
    const media = (html: string) => html.replace(FIG, (_m, f: string) => { figs.add(f); return `<img class="fig" src="${f}">`; });
    for (const { unit, problem: p } of items) {
      const hints = p.hints.filter((h) => h.pct <= 100).map((h) =>
        `<details><summary>${h.pct === 0 && h.kw === "diagram" ? "Diagram" : `Hint ${h.pct}%${h.kw ? ` · ${h.kw}` : ""}`}</summary>${media(h.html)}</details>`).join("");
      apkg.addNote({
        Code: p.code,
        Chapter: `Ch ${unit.chapter ?? "?"} ${unit.chapterTitle}`,
        Title: p.title + (p.required ? ' <span class="req">[important]</span>' : ""),
        Source: `${p.source} · ${p.points}${unit.mode === "uni" ? "♠" : "♣"}`,
        Statement: media(p.statement),
        Hints: hints,
        Diagram: p.solutionFig ? media(`<img class="fig" src="/figs/${p.solutionFig}" alt="diagram">`) : "",
        KeyIdea: media(p.key),
        Insights: p.insights.length ? `<ol>${p.insights.map((x) => `<li>${media(x)}</li>`).join("")}</ol>` : "",
        Solution: media(p.solution) + (p.link ? `<div class="meta">Source: <a href="${p.link}">${p.source}</a></div>` : ""),
      }, { modelId, deck: deckFor(unit), noteId: `review-${studentId}-${p.code}`, tags: ["review", `unit::${unit.code}`] });
    }
    for (const f of figs) apkg.addMedia(f, await readFile(path.join(process.cwd(), "public", "figs", f)));
    return await apkg.save();
  } finally {
    apkg.close();
  }
}
