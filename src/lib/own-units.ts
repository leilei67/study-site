import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Index, Unit } from "./content";
import { readJson } from "./read-json.ts";

// Units made on this Mac, by skills/uni-handouts/build.py --install, and sheets from the website (install-unit.ts). They are outside git, so an update of the app never touches them.
// For each unit: CODE.json, CODE.pdf, CODE.svg (its picture), CODE.png (its cover) and CODE-*.svg (diagrams).
export const OWN = path.join(process.cwd(), ".data", "units");

/** The path of one of these files, if it is there. */
export function ownFile(name: string, dir = OWN): string | null {
  const file = path.join(dir, name);
  return /^[A-Z0-9]{2,12}(-[\w-]+)?\.(json|pdf|svg|png)$/.test(name) && existsSync(file) ? file : null;
}

export function ownUnits(dir = OWN): Unit[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^[A-Z0-9]{2,12}\.json$/.test(f)).sort().flatMap((f) => readJson<Unit>(path.join(dir, f)) ?? []);
}

/** The app's index with your own units in it. A unit of yours replaces one of the app's with the same code. */
export function withOwn(index: Index, own: Unit[]): Index {
  if (!own.length) return index;
  const mine = new Set(own.map((u) => u.code));
  const books = index.books.map((b) => ({ ...b, chapters: b.chapters.map((c) => ({ ...c, units: c.units.filter((u) => !mine.has(u.code)) })).filter((c) => c.units.length) }));
  for (const u of own) {
    let book = books.find((b) => b.title === u.book);
    if (!book) {
      book = { title: u.book, chapters: [] };
      books.splice(books.findLastIndex((b) => b.chapters.some((c) => c.units.some((x) => x.mode === "uni"))) + 1, 0, book);
    }
    const required = u.problems.filter((p) => p.required).length;
    book.chapters.push({ number: u.chapter, title: u.chapterTitle, units: [{ code: u.code, mode: u.mode, title: u.title, target: u.target, total: u.total, problems: u.problems.length, required }] });
  }
  return { books: books.filter((b) => b.chapters.length) };
}
