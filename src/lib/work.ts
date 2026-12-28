import type { Unit } from "./content";
import type { psets } from "./schema";

export type Pset = typeof psets.$inferSelect;
export const SOLVED = new Set(["solved", "solved-hints"]);

/** Hours of confirmed study that belong to no unit (lib/study-time.ts), such as past papers. */
export const hoursElsewhere = (work: Pick<Pset, "unit" | "hours">[]) => work.reduce((n, w) => n + (w.unit ? 0 : w.hours), 0);

export function unitProgress(unit: Unit, submissions: Pick<Pset, "results" | "hours">[], marks: Set<string>, started: boolean) {
  const active = new Set(unit.problems.map((p) => p.code));
  const credited = new Set(submissions.flatMap((p) => Object.keys(p.results)
    .filter((code) => active.has(code) && SOLVED.has(p.results[code]))));
  const marked = new Set(unit.problems.filter((p) => marks.has(p.code) && !credited.has(p.code)).map((p) => p.code));
  const solved = new Set([...credited, ...marked]);
  const clubs = unit.problems.reduce((n, p) => n + (solved.has(p.code) ? p.points : 0), 0);
  const hours = submissions.reduce((s, p) => s + p.hours, 0);
  const complete = unit.mode !== "uni" || unit.problems.every(p => !p.required || solved.has(p.code));
  const status = complete && clubs >= unit.target[1] ? "stretch" : complete && clubs >= unit.target[0] ? "done"
    : started || submissions.length || marked.size ? "started" : "new";
  return { unit, clubs, hours, status, solved, credited, marked } as const;
}
export type UnitProgress = ReturnType<typeof unitProgress>;
