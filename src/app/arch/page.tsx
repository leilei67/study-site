import type { Metadata } from "next";
import { allUnits } from "@/lib/content";
import type { Entry } from "@/lib/find-problem";
import { progressFor } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { FindProblem } from "./find";

export const metadata: Metadata = { title: "Find a problem" };

/** OTIS-WEB's ARCH index: look up any problem by the code printed on its handout, or by name. */
export default async function ArchIndex({ searchParams }: PageProps<"/arch">) {
  const { q } = await searchParams, query = typeof q === "string" ? q : ""; // /profile links here with a difficulty or a book
  const { byUnit, hintViews } = await progressFor(await requireUser());
  const furthest = new Map<string, number>();
  for (const { problem, pct } of hintViews) if (pct <= 100) furthest.set(problem, Math.max(pct, furthest.get(problem) ?? 0));
  const units = allUnits();
  const entries: Entry[] = units.flatMap((u) => u.problems.map((p) => ({
    code: p.code, title: p.title, unit: u.code, unitTitle: u.chapterTitle, source: p.source,
    words: [p.code, p.title, p.source, u.code, u.chapterTitle, u.title, u.course, u.book, `D${p.D}`, ...p.themes].join(" ").toLowerCase(),
    points: `${p.points}${u.mode === "uni" ? "♠" : "♣"}`, required: p.required,
    solved: byUnit.get(u.code)!.solved.has(p.code), hint: furthest.get(p.code) ?? null,
  })));
  const hints = units.reduce((n, u) => n + u.problems.reduce((m, p) => m + p.hints.length, 0), 0);
  return (
    <>
      <h1>🗼 Find a problem</h1>
      <p className="muted small">{entries.length} problems with {hints} hints. Type the green code from a handout, a name, a source or a topic.</p>
      <FindProblem key={query} entries={entries} initial={query} />
    </>
  );
}
