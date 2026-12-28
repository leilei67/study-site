import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { ownFile, ownUnits, withOwn } from "./own-units";
import { readJson } from "./read-json";

// Written by ~/.claude/skills/problem-units/scripts/export_site.py. Solutions live here, server-side only.
// Units made on this Mac are in .data/units instead (own-units.ts).
const ROOT = path.join(process.cwd(), "content");

export type Hint = { pct: number; kw: string; html: string };
export type Problem = {
  useful?: boolean;
  code: string; n: number | string; sec: string; title: string; source: string; link: string | null;
  D: number; points: number; required: boolean; statement: string; hints: Hint[];
  key: string; insights: string[]; solution: string; solutionSource: string; themes: string[]; solutionFig: string | null;
  program?: string | null; lang?: string;
  guide?: { difficulty: string; source: string; tags: string[] }; // as listed in the USACO Guide
  tutor: { statement: string; key: string; solution: string; program?: string | null; hints: { pct: number; text: string }[] };
};
export type Example = {
  worked?: boolean;
  code: string; n: number; title: string; source: string; statement: string; fig: string | null;
  intro: string; steps: string[]; after: string; solution: string; solutionFig: string | null; program?: string | null;
};
export type Unit = {
  mode?: "uni" | "nonuni";
  track?: "B" | "D" | "Z";
  code: string; title: string; course: string; updated: string; book: string; chapter: number | null;
  chapterTitle: string; target: [number, number]; total: number; hasPdf: boolean;
  reading: string; recipe: string; warning: string; topics: { head: string; text: string }[];
  examples: Example[]; problems: Problem[];
  archivedExamples?: Example[]; archivedProblems?: Problem[];
  sheetRevision?: number; // of a sheet from the sheets website
};
export type UnitSummary = { mode?: "uni" | "nonuni"; code: string; title: string; target: [number, number]; total: number; problems: number; required: number };
export type Index = { books: { title: string; chapters: { number: number | null; title: string; units: UnitSummary[] }[] }[] };

export const USACO = "USACO Bronze"; // the book's title

export function getIndex(): Index {
  return withOwn(readJson<Index>(path.join(ROOT, "index.json")) ?? { books: [] }, ownUnits());
}

export function getUnit(code: string): Unit | null {
  if (!/^[A-Z0-9]{2,12}$/.test(code)) return null;
  return readJson<Unit>(unitPath(code));
}

export const unitPath = (code: string) => ownFile(`${code}.json`) ?? path.join(ROOT, "units", `${code}.json`);

export function allUnits(): Unit[] {
  return getIndex().books.flatMap((b) => b.chapters.flatMap((c) => c.units.map((u) => getUnit(u.code)!).filter(Boolean)));
}

export function findProblem(code: string): { unit: Unit; problem: Problem } | null {
  for (const unit of allUnits()) {
    const problem = unit.problems.find((p) => p.code === code) ?? unit.archivedProblems?.find((p) => p.code === code);
    if (problem) return { unit, problem };
  }
  return null;
}

export function findExample(code: string): { unit: Unit; example: Example } | null {
  for (const unit of allUnits()) {
    const example = unit.examples.find((e) => e.code === code) ?? unit.archivedExamples?.find((e) => e.code === code);
    if (example) return { unit, example };
  }
  return null;
}

export function pdfPath(code: string): string | null {
  const p = ownFile(`${code}.pdf`) ?? path.join(ROOT, "pdfs", `${code}.pdf`);
  return /^[A-Z0-9]{2,12}$/.test(code) && existsSync(p) ? p : null;
}

/** A coding unit: its problems have reference programs and are submitted as code. */
export function isCoding(u: Unit): boolean {
  return u.problems.some((p) => p.program);
}

/** The unit's picture: one drawn for it (public/figs/unit-<CODE>.svg), else the first walkthrough's diagram, else the first problem's. */
export function unitThumb(u: Unit): string | null {
  if (ownFile(`${u.code}.svg`)) return `/figs/${u.code}.svg`;
  const drawn = `/figs/unit-${u.code}.svg`;
  if (existsSync(path.join(process.cwd(), "public", drawn))) return drawn;
  if (u.examples[0]?.fig) return `/figs/${u.examples[0].fig}`;
  for (const p of u.problems) {
    const m = p.hints[0]?.html.match(/src="(\/figs\/fig-[0-9a-f]{16}\.svg)"/);
    if (m) return m[1];
  }
  return null;
}

/** A picture of the handout's first page, made by scripts/make-covers.py. */
export function unitCover(u: Unit): string | null {
  if (ownFile(`${u.code}.json`)) return ownFile(`${u.code}.png`) && `/figs/${u.code}.png`;
  const cover = `/covers/${u.code}.png`;
  return u.hasPdf && existsSync(path.join(process.cwd(), "public", cover)) ? cover : null;
}

/** The problem's diagram (its 0% hint), if it has one. */
export function problemFig(p: Problem): string | null {
  const h = p.hints.find((x) => x.pct === 0 && x.kw === "diagram");
  return h?.html.match(/src="(\/figs\/fig-[0-9a-f]{16}\.svg)"/)?.[1] ?? null;
}
