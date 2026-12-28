// Guesses how long I studied each day from when I was active on the study pages. study-days.ts keeps it in the database.

/** What a sign of activity says besides that I was there. These numbers are in the database, so they never change. */
export const OPENED = 1; // I opened the questions
export const LEFT = 2; // no study page is on the screen any more: I closed it or went to something else
export const SOLUTIONS = 3; // I opened the solutions of a past paper, so I have finished working on it
export type Sign = typeof OPENED | typeof LEFT | typeof SOLUTIONS;
/** One sign of activity: when, in minutes since 1970, and on what: a unit's code, or a name such as a past paper's. */
export type Ping = [minute: number, place: string, sign?: Sign];
/** Hours by unit code. "" is time on anything else. */
export type Split = Record<string, number>;

export const EVERY = 5; // minutes. Activity on one thing is noted at most this often.
const BREAK = 45; // minutes. A longer gap ends the session; a shorter one counts, because I may be working on paper.
const ON_PAPER = 180; // minutes. After opening the questions, coming back to the same sheet or past paper this soon means that I was working on it.
const DAY_STARTS = 4; // o'clock. Work after midnight belongs to the evening before.

/** Pages where being active counts as studying. */
export const STUDY_PAGE = /^\/(unit|pdf|arch|papers\/[^/]+|chats\/ai|files\/read)\/./;

/** The study day a moment belongs to, as "YYYY-MM-DD". */
export function dayOf(at: Date): string {
  const d = new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours() - DAY_STARTS);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A stretch of a day on the calendar, in minutes since 1970. `places` is what I was on, by time spent. */
export type Block = { from: number; to: number; places: Record<string, number> };

export const STEP = 15; // minutes. Blocks start and end on quarters of an hour.
const nearest = (minute: number) => Math.round(minute / STEP) * STEP;

/** The end of the quarter of an hour that a minute is in: how far the calendar of today goes, so that no block is still to come. */
export const quarterEnd = (minute: number) => (Math.floor(minute / STEP) + 1) * STEP;

/** The first and last minute of a study day. */
export function dayRange(day: string): [open: number, close: number] {
  const [y, m, d] = day.split("-").map(Number), at = (date: number) => +new Date(y, m - 1, date, DAY_STARTS) / 60_000;
  return [at(d), at(d + 1)];
}

/**
 * When I seem to have studied. Each sign of activity lasts until the next one, or EVERY minutes if a break follows, or no time if I left.
 * A single glance is not studying, and neither is flicking through pages for less than EVERY minutes.
 */
export function guessBlocks(pings: Ping[]): Block[] {
  const found: (Block & { last: number })[] = [];
  const sorted = [...pings].sort((a, b) => a[0] - b[0]); // those of one minute stay in order
  const finished = new Set<string>(); // papers whose solutions I opened: the questions are then only open for marking
  let open = ""; // the sheet or paper whose questions I opened, until I go to something else
  sorted.forEach(([at, place, sign], i) => {
    if (sign === SOLUTIONS) finished.add(place);
    if (place !== open || finished.has(place)) open = "";
    if (sign === OPENED && !finished.has(place)) open = place;
    const [next, then] = sorted[i + 1] ?? [Infinity], gap = next - at, lasts = gap <= (open && then === open && sign !== LEFT ? ON_PAPER : BREAK) ? gap : sign === LEFT ? 0 : EVERY;
    let b = found[found.length - 1];
    if (b?.to !== at) found.push(b = { from: at, to: at, places: {}, last: at });
    b.to = at + lasts;
    b.last = at;
    if (lasts) b.places[place] = (b.places[place] ?? 0) + lasts;
  });
  return found.filter((b) => b.last - b.from >= EVERY).map(({ from, to, places, last }) => {
    const main = Object.entries(places).filter(([, spent]) => spent >= EVERY); // not the pages I only passed
    const start = Math.min(nearest(from), Math.floor(last / STEP) * STEP); // so that a block never leaves its day
    return { from: start, to: Math.max(start + STEP, nearest(to)), places: main.length ? Object.fromEntries(main) : places };
  });
}

/**
 * What I seem to have studied after I saved a day that was not over. `seen` is the last sign of activity the saved blocks
 * were based on: a guess from before it never comes back, even if I removed it, and time I saved a block for is left out.
 */
export function guessAfter(saved: Block[], pings: Ping[], seen: number): Block[] {
  const shown = guessBlocks(pings.filter(([at]) => at <= seen)), start = Math.max(nearest(seen), ...shown.map((b) => b.to));
  const later = guessBlocks(pings.filter(([at]) => at >= seen)).map((b) => ({ ...b, from: Math.max(b.from, start) })).filter((b) => b.from < b.to);
  return saved.reduce((free, s) => free.flatMap((b) => [{ ...b, to: Math.min(b.to, s.from) }, { ...b, from: Math.max(b.from, s.to) }].filter((part) => part.from < part.to)), later);
}

/** Where a block of `length` minutes goes when it is pasted at `at`: after any block already there, and cut short at the next one or the end of the day. */
export function fit(blocks: Block[], at: number, length: number, close: number): { from: number; to: number } | null {
  const from = [...blocks].sort((a, b) => a.from - b.from).reduce((t, b) => (b.from <= t && b.to > t ? b.to : t), at);
  return from < close ? { from, to: Math.min(from + length, close, ...blocks.filter((b) => b.from > from).map((b) => b.from)) } : null;
}

/** The hours of the blocks, shared by the time spent on each unit. Time covered by two blocks counts once. */
export function splitBlocks(blocks: Block[], isUnit: (place: string) => boolean): Split {
  const split: Split = {};
  let covered = 0;
  for (const { from, to, places } of [...blocks].sort((a, b) => a.from - b.from)) {
    const hours = (to - Math.max(from, covered)) / 60;
    if (hours <= 0) continue;
    covered = to;
    const all = Object.values(places).reduce((a, b) => a + b, 0);
    for (const [place, spent] of all ? Object.entries(places) : [["", 1] as const]) {
      const unit = isUnit(place) ? place : "";
      split[unit] = (split[unit] ?? 0) + (hours * spent) / (all || 1);
    }
  }
  return split;
}

/** A number of hours as "45m", "2h" or "1h 30m". */
export function duration(hours: number): string {
  const all = Math.round(hours * 60), h = Math.floor(all / 60), m = all % 60;
  return [h > 0 && `${h}h`, (m > 0 || !h) && `${m}m`].filter(Boolean).join(" ");
}

export const totalHours = (split: Split) => Math.round(Object.values(split).reduce((a, b) => a + b, 0) * 100) / 100;

/** Confirmed days in the shape of recorded work, so that they count towards units, ♥ and levels in the same way. */
export function studyWork(days: { day: string; split: Split | null }[]) {
  return days.flatMap(({ day, split }) => Object.entries(split ?? {}).map(([unit, hours]) => ({ unit, hours, results: {}, createdAt: new Date(`${day}T23:59`) })));
}

/** The day `n` days later, or earlier when `n` is negative. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + n, 12));
}

/** The seven days from Monday of the week a day is in. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, -((new Date(`${day}T12:00`).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The whole weeks that cover the month a day is in. */
export function monthOf(day: string): string[] {
  const days: string[] = [], month = day.slice(0, 7);
  for (let week = weekOf(`${month}-01`); week.some((d) => d.startsWith(month)); week = weekOf(addDays(week[6], 1))) days.push(...week);
  return days;
}
