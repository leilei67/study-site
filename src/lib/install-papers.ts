import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { goodNames } from "./own-papers.ts";
import { paperFile } from "./paper-files.ts";

/** A file of a past paper as the sheets website lists it: "… - Questions.pdf", "… - Solutions.pdf", or "… - Skeleton Types.hs" for one that a
 *  Haskell test starts from. `total` is what the paper is out of. */
export type PaperFile = { course: string; name: string; size: number; total: number | null };

/** "2025 05 May Exam", from the name of one of its files. */
export const paperTitle = (name: string) => name.replace(/ - (?:(?:Questions|Solutions)\.pdf|Skeleton .+)$/, "");

/** Where a file goes in the library, or null when its name is not one of a paper. */
function place(library: string, f: PaperFile): string | null {
  const m = /^(.+) - (?:(?:Questions|Solutions)\.pdf|Skeleton (\w[\w-]{0,59}\.(?:hs|html|txt|pdf)))$/.exec(f.name);
  return m && goodNames(f.course, m[1]) ? paperFile(library, { course: f.course, title: m[1] }, m[2] ? path.join("Skeleton", m[2]) : f.name) : null;
}

/** The papers that are not in the library yet. A file that is there is never replaced, because you may have written on it. */
export const missing = (library: string, files: PaperFile[]) => files.filter((f) => { const to = place(library, f); return to && !existsSync(to); });

/** Puts a paper in the library, all of it or nothing. */
export function savePaper(library: string, f: PaperFile, bytes: Uint8Array) {
  const to = place(library, f);
  if (!to || existsSync(to)) return;
  if (bytes.length !== f.size || (f.name.endsWith(".pdf") && Buffer.from(bytes.subarray(0, 5)).toString() !== "%PDF-")) throw new Error(`${f.name} did not arrive whole.`);
  const part = path.join(path.dirname(to), `.${f.name}.part`); // the library skips names with a dot in front
  mkdirSync(path.dirname(to), { recursive: true });
  writeFileSync(part, bytes);
  renameSync(part, to);
}

/** Adds what the papers are out of to paper-totals.json, so that a mark can be typed as "34". Totals that are there stay. */
export function addTotals(library: string, files: PaperFile[]) {
  const file = path.join(library, "paper-totals.json"), given = files.flatMap((f) => (f.total ? [[`${f.course}/${f.name.replace(/ - \w+\.pdf$/, "")}`, f.total]] : []));
  let mine: Record<string, number> = {};
  if (existsSync(file)) try { mine = JSON.parse(readFileSync(file, "utf8")); } catch { return; } // left for you to mend
  const all = { ...Object.fromEntries(given), ...mine };
  if (Object.keys(all).length === Object.keys(mine).length) return;
  mkdirSync(library, { recursive: true });
  writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + "\n");
}
