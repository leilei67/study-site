// What sheets and past papers are called and how a mark is typed. Plain functions, so the page, the action and the tests share them.
export const SITTINGS = ["January", "Interim", "May", "Other"] as const;
export type Sitting = (typeof SITTINGS)[number];
export type Mark = { score: number; total: number };

/** "2026 02 Mid-term" -> Interim. A resit replaces the May exam, so it is listed there. */
export function sittingOf(title: string): Sitting {
  if (/\bjan/i.test(title)) return "January";
  if (/interim|mid-?\s?term/i.test(title)) return "Interim";
  return /\bmay\b|resit/i.test(title) ? "May" : "Other";
}

const KNOWN = /\b(?:(?:19|20)\d\d|0\d|jan(?:uary)?|may|interim|mid-?\s?term|haskell|test|exam|resit)\b/gi;
/** The year is enough to tell papers of one course and sitting apart. A title that says more, like "2024 June Paper 2", or has no year, stays whole. */
export function shortName(title: string): string {
  const year = title.match(/\b(?:19|20)\d\d\b/)?.[0];
  return year && !title.replace(KNOWN, "").trim() ? year + (/resit/i.test(title) ? " resit" : "") : title;
}

/** The number in "Sheet 7", "Problem Sheet 7" or "Sheet 7 · Uniform continuity", or null for anything else. */
export const sheetNumber = (title: string): string | null => title.match(/^(?:problem\s+)?sheet\s*0*(\d+[a-z]?)\b/i)?.[1] ?? null;

const sheetId = (title: string) => sheetNumber(title) ?? title.split(" · ")[0].trim().toLowerCase();
/** Whether two titles mean the same sheet: a unit called "Sheet 7 · Uniform continuity" was made from "Problem Sheet 7". */
export const sameSheet = (a: string, b: string) => sheetId(a) === sheetId(b);

/** What to call a chat about a sheet or paper: "Analysis PS6", "Analysis 2020 Jan". */
export function chatName(course: string, title: string): string {
  const sheet = sheetNumber(title);
  if (sheet) return `${course} PS${sheet}`;
  const sitting = { January: " Jan", Interim: " Interim", May: /resit/i.test(title) ? "" : " May", Other: "" }[sittingOf(title)], short = shortName(title);
  return `${course} ${short.replace("resit", "Resit")}${short === title ? "" : sitting}`;
}

/** The first line of every message for a chat elsewhere. */
export const nameChat = (name: string) => `Name this chat "${name}". If you have a tool that renames the chat, use it now.`;

/** "34" (out of the paper's total), "34/40" or "85%". An empty text means no mark. */
export function parseMark(text: string, total: number | null): Mark | null | { error: string } {
  if (!text.trim()) return null;
  const m = text.trim().match(/^(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?)|(%))?$/);
  if (!m) return { error: "Type it like 34 or 34/40" };
  const score = Number(m[1]), outOf = m[2] ? Number(m[2]) : m[3] ? 100 : total;
  if (!outOf) return { error: "Add the total, like 34/40" };
  if (score > outOf) return { error: `Max ${outOf}` };
  return outOf > 1000 ? { error: "That total is too big" } : { score, total: outOf };
}

/** The ♠ a past paper is worth once its mark is above 0, whatever the mark is. January tests are short, so they are worth less, but not the Haskell ones. */
export const paperWorth = (title: string) => (sittingOf(title) === "January" && !/haskell/i.test(title) ? 10 : 20);
/** The ♠ these past papers have earned. A paper that is marked and upsolved is listed twice, but counts once. A blitz earns half, and marking or upsolving that paper earns the rest. */
export function paperSpades(papers: { course: string; title: string; mark: Mark; blitz?: boolean }[]): number {
  const earned = new Map<string, number>();
  for (const p of papers) if (p.mark.score > 0) {
    const id = `${p.course}/${p.title}`;
    earned.set(id, Math.max(earned.get(id) ?? 0, paperWorth(p.title) / (p.blitz ? 2 : 1)));
  }
  return [...earned.values()].reduce((sum, spades) => sum + spades, 0);
}

/** Each paper once, on the day it was first marked, upsolved or blitzed. */
export function firstDone<T extends { course: string; title: string; at: Date }>(papers: T[]): T[] {
  const first = new Map<string, T>();
  for (const p of [...papers].sort((a, b) => +a.at - +b.at)) if (!first.has(`${p.course}/${p.title}`)) first.set(`${p.course}/${p.title}`, p);
  return [...first.values()];
}

/** What a blitz aims for, in percent of the marks, in under half the time. */
export const BLITZ_GOAL = 70;

export const percent = (m: Mark) => Math.round((100 * m.score) / m.total);

/** Mean of the percentages, so a paper out of 120 counts the same as one out of 40. */
export function average(marks: Mark[]): number | null {
  return marks.length ? Math.round(marks.reduce((sum, m) => sum + (100 * m.score) / m.total, 0) / marks.length) : null;
}
