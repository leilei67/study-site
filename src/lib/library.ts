import "server-only";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { splitName } from "./ai-log";
import { foldersIn, paperFile, paperFolder, tidyPapers } from "./paper-files";
import { blitzPath, readBlitz } from "./paper-blitz";
import { readMarking } from "./paper-marking";
import type { Mark } from "./paper-marks";
import { readUpsolved, upsolvedPath } from "./paper-upsolved";

// One folder with copies of my notes, papers and sheets: library/<section>/<course>/<file>.
// "Sheet 5 - Questions.pdf" and "Sheet 5 - Solutions.pdf" belong together. New files only need to be put there.
// A past paper then gets a folder of its own, library/PPQs/<course>/<title>, with everything about it: see paper-files.ts.
export const STUDY_DIR = process.env.STUDY_DIR || path.join(process.cwd(), "library");
export const SECTIONS = ["Problem sheets", "PPQs", "Notes"] as const;
export type Section = (typeof SECTIONS)[number];
export type LibFile = { path: string; role: string; ext: string; real: string; from: string; ok: boolean };
export type Paper = { key: string; section: Section; course: string; title: string; files: LibFile[] };

/** A paper by where it is, so its mark survives replacing the PDF. */
export const paperId = (p: Pick<Paper, "course" | "title">) => `${p.course}/${p.title}`;
export const paperHref = (p: Pick<Paper, "course" | "title">) => `/papers/${encodeURIComponent(p.course)}/${encodeURIComponent(p.title)}`;
export const fileHref = (f: LibFile) => `/files/open/${f.path.split("/").map(encodeURIComponent).join("/")}`;

/** The same file on a page of the site, which can tell when I leave it (components/study-timer.tsx). */
export const readHref = (f: LibFile) => fileHref(f).replace("/files/open/", "/files/read/");

const courseFiles = (dir: string) => readdirSync(dir, { withFileTypes: true })
  .filter((f) => !/^(\.|desktop\.ini$|thumbs\.db$)/i.test(f.name) && (f.isFile() || f.isSymbolicLink())).map((f) => f.name);
const hashes = new Map<string, string>();

/** A paper's key: chats are filed under it, so it stays the same when the file is renamed or moved. */
function contentHash(file: string): string {
  const s = statSync(file), id = `${file}|${s.mtimeMs}|${s.size}`;
  if (!hashes.has(id)) hashes.set(id, createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 32));
  return hashes.get(id)!;
}

/** Where each copy came from, by "<section>/<course>/<file>". Chats name files as they were called there. */
function sources(): Record<string, string> {
  try { return JSON.parse(readFileSync(path.join(STUDY_DIR, "sources.json"), "utf8")); } catch { return {}; }
}

/** What each past paper is out of, by "<course>/<title>". A paper that is not listed needs its mark typed as "34/40". */
export function paperTotals(): Record<string, number> {
  try { return JSON.parse(readFileSync(path.join(STUDY_DIR, "paper-totals.json"), "utf8")); } catch { return {}; }
}

export const folderPath = (p: Pick<Paper, "course" | "title">) => paperFolder(path.resolve(STUDY_DIR), p);
export const scriptPath = (p: Pick<Paper, "course" | "title">) => paperFile(path.resolve(STUDY_DIR), p, `${p.title} - My answers.pdf`);

/** The mark and feedback for a past paper. The marking AI writes this file and so does the mark box, so it is the only copy. */
export const markingPath = (p: Pick<Paper, "course" | "title">) => paperFile(path.resolve(STUDY_DIR), p, "Marking.typ");
/** Reports from before 24 December 2026 are Markdown with LaTeX. They stay as they are until the paper is marked again, and then the Typst file counts. */
const oldMarkingPath = (p: Pick<Paper, "course" | "title">) => markingPath(p).replace(/typ$/, "md");
const markingFile = (p: Pick<Paper, "course" | "title">) => (!existsSync(markingPath(p)) && existsSync(oldMarkingPath(p)) ? oldMarkingPath(p) : markingPath(p));
export const markedInLatex = (p: Pick<Paper, "course" | "title">) => markingFile(p).endsWith(".md");
export function markingText(p: Pick<Paper, "course" | "title">): string {
  const file = markingFile(p);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}
export function saveMarkingText(p: Pick<Paper, "course" | "title">, text: string) {
  const file = markingFile(p);
  if (!text) return rmSync(file, { force: true });
  writeFileSync(file, text);
}

function readFileEntry(rel: string, from = ""): LibFile {
  const { role, ext } = splitName(path.basename(rel)), full = path.join(STUDY_DIR, rel);
  try {
    const real = realpathSync(full);
    return { path: rel, role, ext, real, from, ok: statSync(real).isFile() };
  } catch {
    return { path: rel, role, ext, real: "", from, ok: false }; // a link to a file that is gone
  }
}

const natural = new Intl.Collator("en", { numeric: true });

/** The files of each sheet or paper of a course, by title. A paper's folder also holds files that are not listed, such as its mark. */
function filesByTitle(section: Section, course: string): Map<string, string[]> {
  const dir = path.join(STUDY_DIR, section, course), groups = new Map<string, string[]>();
  const add = (title: string, file: string) => groups.set(title, [...(groups.get(title) ?? []), `${section}/${course}/${file}`]);
  if (section !== "PPQs") for (const f of courseFiles(dir)) add(splitName(f).title, f);
  else for (const title of foldersIn(dir)) for (const f of courseFiles(path.join(dir, title))) if (splitName(f).title === title) add(title, `${title}/${f}`);
  return groups;
}

function coursesOf(section: Section): string[] {
  if (section === "PPQs") tidyPapers(STUDY_DIR);
  return foldersIn(path.join(STUDY_DIR, section)).sort(natural.compare);
}

/** Only the names of the papers in a section. Unlike papers(), it opens no file. */
export const fileTitles = (section: Section): { course: string; title: string }[] =>
  coursesOf(section).flatMap((course) => [...filesByTitle(section, course).keys()].sort(natural.compare).map((title) => ({ course, title })));

/** Everything in the folder, by section, course and title. */
export function papers(sections: readonly Section[] = SECTIONS): Paper[] {
  const from = sources();
  return sections.flatMap((section) => coursesOf(section).flatMap((course) =>
    [...filesByTitle(section, course)].sort(([a], [b]) => (section === "PPQs" ? natural.compare(b, a) : natural.compare(a, b))).map(([title, found]) => {
      const files = found.map((f) => readFileEntry(f, from[`${section}/${course}/${path.basename(f)}`]));
      const order = ["Questions", "Solutions", "My answers"], sorted = files.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
      let key = "";
      try { if (section !== "Notes" && sorted[0].ok) key = contentHash(sorted[0].real); } catch { sorted[0].ok = false; }
      return { key: key || createHash("sha256").update(`${section}/${course}/${title}`).digest("hex").slice(0, 32), section, course, title, files: sorted };
    })));
}

export type MarkedPaper = Paper & { mark: Mark; at: Date; blitz?: boolean };
/** Every past paper with a mark, and when it was first marked: the day its (older) marking file was made, because later marks are written into the same file. */
export function markedPapers(): MarkedPaper[] {
  return papers(["PPQs"]).flatMap((p) => {
    const { mark } = readMarking(markingText(p));
    return mark ? [{ ...p, mark, at: statSync(existsSync(oldMarkingPath(p)) ? oldMarkingPath(p) : markingPath(p)).birthtime }] : [];
  });
}

/** Every past paper with an upsolved mark, and when it was first upsolved. Changing the mark keeps the day; clearing it removes the file, so the paper can be upsolved afresh. */
export function upsolvedPapers(): MarkedPaper[] {
  return papers(["PPQs"]).flatMap((p) => {
    const mark = readUpsolved(STUDY_DIR, p);
    return mark ? [{ ...p, mark, at: statSync(upsolvedPath(STUDY_DIR, p)).birthtime }] : [];
  });
}

/** Every past paper with a blitz mark, and when it was first blitzed. */
export function blitzedPapers(): MarkedPaper[] {
  return papers(["PPQs"]).flatMap((p) => {
    const { mark } = readBlitz(STUDY_DIR, p);
    return mark ? [{ ...p, mark, at: statSync(blitzPath(STUDY_DIR, p)).birthtime, blitz: true }] : [];
  });
}

/** The file on disk behind a path in the folder, or null for anything outside it. */
export function libraryFile(rel: string): string | null {
  const parts = rel.split("/"), inFolder = parts[0] === "PPQs";
  if (parts.length !== (inFolder ? 4 : 3) || !(SECTIONS as readonly string[]).includes(parts[0]) || parts.some((p) => !p || p.startsWith("."))) return null;
  if (inFolder && splitName(parts[3]).title !== parts[2]) return null; // a paper's mark and reflection are on its page
  const f = readFileEntry(rel);
  return f.ok && /^(pdf|typ|md|txt|tex)$/.test(f.ext) ? f.real : null;
}
