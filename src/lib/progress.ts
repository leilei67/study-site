import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { allUnits, type Unit } from "./content";
import { hoursElsewhere, unitProgress, SOLVED } from "./work";
import { levelOf } from "./levels";
import { blitzedPapers, markedPapers, upsolvedPapers } from "./library";
import { paperSpades } from "./paper-marks";
import { confirmedStudy } from "./study-days";
export type { Pset, UnitProgress } from "./work";
export { SOLVED };

export const RESULTS = [
  ["solved", "Solved, no hints"],
  ["solved-hints", "Solved with hints"],
  ["partial", "Partial progress"],
  ["stuck", "Stuck / read solution"],
] as const;
export const RESULT_LABEL: Record<string, string> = Object.fromEntries(RESULTS);

export async function progressFor(user: { id: number }) {
  const db = await getDb();
  const [psets, hints, marks, studied] = await Promise.all([
    db.select().from(schema.psets).where(eq(schema.psets.userId, user.id)).orderBy(desc(schema.psets.createdAt)),
    db.select().from(schema.hintViews).where(eq(schema.hintViews.userId, user.id)),
    db.select().from(schema.marks).where(eq(schema.marks.userId, user.id)),
    confirmedStudy(user.id),
  ]);
  const marked = new Set(marks.map((m) => m.problem));
  const viewed = new Set(hints.map((h) => h.problem));
  const units = allUnits().map((unit) => unitProgress(unit, [...psets, ...studied].filter((p) => p.unit === unit.code),
    marked, unit.problems.some((p) => viewed.has(p.code))));
  const byUnit = new Map(units.map((u) => [u.unit.code, u]));
  const papers = markedPapers(), upsolved = upsolvedPapers(), blitzed = blitzedPapers(), otherHours = hoursElsewhere(studied);
  const stats = levelOf(units, paperSpades([...papers, ...upsolved, ...blitzed]), otherHours);
  return { byUnit, psets, marks, papers, upsolved, blitzed, studied, otherHours, hintViews: hints, stats };
}

/** Clubs a new submission may claim: solved problems not already credited in an accepted pset. */
export function claimable(unit: Unit, results: Record<string, string>, alreadySolved: Set<string>) {
  return unit.problems.filter((p) => SOLVED.has(results[p.code] ?? "") && !alreadySolved.has(p.code))
    .reduce((s, p) => s + p.points, 0);
}

/** My latest result on every unit question of a course, for the AI that plans the next handout. */
export async function practiceRows(user: { id: number }, mode: string, course?: string) {
  const { psets, marks, hintViews } = await progressFor(user);
  const db = await getDb();
  const read = new Set((await db.select().from(schema.solutionViews).where(eq(schema.solutionViews.userId, user.id))).map((v) => v.problem));
  return allUnits().filter((u) => (u.mode ?? "nonuni") === mode && (!course || u.course === course)).flatMap((u) => u.problems.map((p) => {
    const recorded = psets.find((x) => x.results[p.code]), mark = marks.find((m) => m.problem === p.code); // psets are newest first
    return {
      course: u.course, sheet: u.chapterTitle, unit: u.code, id: p.code, label: String(p.n), topic: p.title, points: p.points, required: p.required,
      status: recorded?.results[p.code] ?? (mark ? "solved" : "todo"), resultAt: recorded?.createdAt ?? mark?.at ?? null,
      opened: hintViews.filter((h) => h.problem === p.code).map((h) => h.pct).sort((a, b) => a - b), solutionSeen: read.has(p.code), note: recorded?.note ?? "",
    };
  }));
}
