// The graphs under "Time Tracking" on /profile: past papers by day and time by subject. A subject is a course with past papers. Plain functions.

const FIRST = ["Analysis", "Calculus", "Haskell"]; // they keep their colours when a course is added

/** The class with a subject's colour (globals.css). Courses outside FIRST take the next colours by name, and grey when none is left. */
export function subjectColor(subject: string, subjects: string[]): string {
  const at = FIRST.indexOf(subject), rest = subjects.filter((s) => !FIRST.includes(s)).sort();
  return `subject${at >= 0 ? at : Math.min(8, FIRST.length + rest.indexOf(subject))}`;
}

const midnight = (d: Date, back: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
/** When each of the last `n` days starts, today last. */
export const lastDays = (today: Date, n: number) => Array.from({ length: n }, (_, i) => midnight(today, n - 1 - i));
/** The Mondays of the last `n` weeks, this week last. */
export const lastWeeks = (today: Date, n: number) => Array.from({ length: n }, (_, i) => midnight(today, 7 * (n - 1 - i) + (today.getDay() + 6) % 7));

/** What happened from each of these moments until the next one, oldest first. */
export function between<T extends { at: Date }>(all: T[], starts: Date[]): T[][] {
  const sorted = [...all].sort((a, b) => +a.at - +b.at);
  return starts.map((from, i) => sorted.filter((x) => x.at >= from && !(x.at >= starts[i + 1])));
}

/** The time on each subject. A place is a unit's code, or the name of a sheet or paper, which starts with its course. */
export function timeBySubject(spent: Map<string, { hours: number }>, subjects: string[], courseOf: (code: string) => string | undefined): { subject: string; hours: number }[] {
  const longest = [...subjects].sort((a, b) => b.length - a.length); // "Analysis 2 2027 May Exam" is not Analysis
  const subjectOf = (place: string) => longest.find((s) => `${courseOf(place) ?? place} `.startsWith(`${s} `));
  return subjects.map((subject) => ({ subject, hours: [...spent].reduce((n, [place, s]) => n + (subjectOf(place) === subject ? s.hours : 0), 0) }));
}
