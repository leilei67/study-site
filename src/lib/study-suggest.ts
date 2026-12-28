// Predicts what a block of study was about while I type its title. The list to choose from is made in study-titles.ts.
import type { Block } from "./study-time";

/** Something I may have studied. `place` is what a block stores: a unit's code, or the name itself. */
export type Title = { place: string; name: string; course: string; kind: string };

const SHOWN = 6;

/** What a block is about, by time spent. */
export const titleOf = (b: Block, titles: Title[]) => Object.entries(b.places).sort((x, y) => y[1] - x[1])
  .map(([place]) => titles.find((t) => t.place === place)?.name ?? place).filter(Boolean).join(", ");

const plain = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
const full = (t: Title) => `${t.course} ${t.name}`.trim();
const starts = (typed: string, t: Title) => [t.name, full(t)].find((name) => name.toLowerCase().startsWith(typed.toLowerCase()));

/**
 * The best guesses for what I am typing, best first: names that start with it, then what I was on nearest to the block
 * (`near`, places in that order), then the order of the list. Every typed word must start a word of the title; "ps6" finds Sheet 6.
 */
export function suggest(typed: string, titles: Title[], near: string[]): Title[] {
  const words = plain(typed).split(" ").filter(Boolean);
  const rank = (t: Title) => { const i = near.indexOf(t.place); return i < 0 ? near.length : i; };
  return titles
    .filter((t) => { const all = plain(`${full(t)} ${t.kind} ${t.place} ${t.name.replace(/^Sheet (\d+).*/, "ps$1")}`); return words.every((w) => all.includes(` ${w}`)); })
    .map((t, i) => ({ t, i, first: starts(typed, t) ? 0 : 1 }))
    .sort((a, b) => a.first - b.first || rank(a.t) - rank(b.t) || a.i - b.i)
    .slice(0, SHOWN).map(({ t }) => t);
}

/** What to show after my typing: the rest of the title, or the whole title when I typed another part of it. */
export function ghost(typed: string, t: Title): string {
  const name = starts(typed, t);
  return name ? name.slice(typed.length) : `  → ${t.name}`;
}

/** What a typed title stands for: something in the list when it is that thing's name or code, and otherwise my own words. */
export function placeFor(typed: string, titles: Title[]): string {
  const text = typed.trim().replace(/\s+/g, " "), same = (s: string) => s.toLowerCase() === text.toLowerCase();
  return titles.find((t) => same(t.name) || same(full(t)) || same(t.place))?.place ?? text;
}
