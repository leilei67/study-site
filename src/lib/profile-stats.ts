import { levelOf } from "./levels.ts";
import { paperSpades, type Mark as PaperMark } from "./paper-marks.ts";
import type { Problem, Unit } from "./content";
import { hoursElsewhere, SOLVED, unitProgress, type Pset } from "./work.ts";

// The numbers on /profile, worked out from recorded work, marked problems and past paper marks. Nothing here is stored.
type Mark = { problem: string; at: Date };
type Work = Pick<Pset, "unit" | "results" | "hours" | "createdAt">;
export type Solve = Pick<Problem, "code" | "title" | "D"> & { book: string; at: Date };

/** Every solved problem once, with its book and when it was first solved. Problems no longer in a unit are left out. */
export function firstSolves(units: Unit[], psets: Work[], marks: Mark[]): Solve[] {
  const first = new Map<string, Date>();
  const add = (code: string, at: Date) => { if (!first.has(code) || at < first.get(code)!) first.set(code, at); };
  for (const p of psets) for (const [code, result] of Object.entries(p.results)) if (SOLVED.has(result)) add(code, p.createdAt);
  for (const m of marks) add(m.problem, m.at);
  return units.flatMap((u) => u.problems.flatMap(({ code, title, D }) => (first.has(code) ? [{ code, title, D, book: u.book, at: first.get(code)! }] : [])));
}

/** Problems with a recorded try that are still not solved. */
export function unsolved(units: Unit[], psets: Work[], marks: Mark[]) {
  const solved = new Set(firstSolves(units, psets, marks).map((s) => s.code)), tried = new Set(psets.flatMap((p) => Object.keys(p.results)));
  return units.flatMap((u) => u.problems.filter((p) => tried.has(p.code) && !solved.has(p.code)));
}

/** The longest run of consecutive days ("YYYY-MM-DD"), counting only days from `since` on. */
export function longestStreak(days: Iterable<string>, since = ""): number {
  let best = 0, run = 0, last = NaN;
  for (const day of [...days].filter((d) => d >= since).sort()) {
    const at = Date.parse(day) / 86_400_000; // read as UTC, so clock changes do not matter
    run = at === last + 1 ? run + 1 : 1;
    last = at;
    best = Math.max(best, run);
  }
  return best;
}

type MarkedPaper = { course: string; title: string; mark: PaperMark; at: Date; blitz?: boolean };
export type Standing = { at: Date; level: number; clubs: number; spades: number };

/** My level, ♣ and ♠ at the end of each day with recorded work, as the work stands now: deleted work leaves no trace. */
export function levelHistory(units: Unit[], psets: Work[], marks: Mark[], papers: MarkedPaper[] = []): Standing[] {
  const times = [...psets.map((p) => p.createdAt), ...marks.map((m) => m.at), ...papers.map((p) => p.at)].sort((a, b) => +a - +b);
  const ends = new Map(times.map((t) => [t.toDateString(), t])); // the last one of a day wins
  return [...ends.values()].map((at) => {
    const marked = new Set(marks.filter((m) => m.at <= at).map((m) => m.problem));
    const done = psets.filter((p) => p.createdAt <= at);
    const then = units.map((u) => unitProgress(u, done.filter((p) => p.unit === u.code), marked, false));
    const { level, meters: [clubs, , spades] } = levelOf(then, paperSpades(papers.filter((p) => p.at <= at)), hoursElsewhere(done));
    return { at, level, clubs: clubs.total, spades: spades.total };
  });
}

export type DayPoints = { date: Date; clubs: number; spades: number };

/** The ♣ and ♠ earned on each of the last `length` days, today last. They add up to the same totals as the history. */
export function dailyPoints(history: Standing[], today: Date, length = 14): DayPoints[] {
  const earned = new Map(history.map((h, i) => [h.at.toDateString(), { clubs: h.clubs - (history[i - 1]?.clubs ?? 0), spades: h.spades - (history[i - 1]?.spades ?? 0) }]));
  return Array.from({ length }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - length + 1 + i);
    return { date, ...(earned.get(date.toDateString()) ?? { clubs: 0, spades: 0 }) };
  });
}

/** Every day of last month and of this month, one list per month. A new month pushes the older one out on its 1st. */
export function lastTwoMonths(today: Date): Date[][] {
  return [-1, 0].map((back) => {
    const year = today.getFullYear(), month = today.getMonth() + back;
    return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => new Date(year, month, i + 1));
  });
}

export type Submission = Pick<Problem, "code" | "title"> & { book: string; result: string; at: Date; pset: number | null };

/** Every recorded result and every problem marked solved, newest first, like Codeforces' list of submissions. */
export function submissions(units: Unit[], psets: (Work & { id: number })[], marks: Mark[]): Submission[] {
  const problems = new Map(units.flatMap((u) => u.problems.map((p) => [p.code, { code: p.code, title: p.title, book: u.book }] as const)));
  const row = (code: string, result: string, at: Date, pset: number | null) => { const p = problems.get(code); return p ? [{ ...p, result, at, pset }] : []; };
  return [
    ...psets.flatMap((p) => Object.entries(p.results).flatMap(([code, result]) => row(code, result, p.createdAt, p.id))),
    ...marks.flatMap((m) => row(m.problem, "marked", m.at, null)),
  ].sort((a, b) => +b.at - +a.at);
}

/** "yesterday", "5 days ago", "13 months ago", counted by calendar days and months. */
export function timeAgo(then: Date, now: Date): string {
  const say = new Intl.RelativeTimeFormat("en", { numeric: "auto" }), date = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = (date(now) - date(then)) / 86_400_000;
  if (days < 30) return say.format(-days, "day");
  const months = Math.max(1, 12 * (now.getFullYear() - then.getFullYear()) + now.getMonth() - then.getMonth() - Number(now.getDate() < then.getDate()));
  return months < 24 ? `${months} month${months === 1 ? "" : "s"} ago` : `${Math.floor(months / 12)} years ago`;
}
