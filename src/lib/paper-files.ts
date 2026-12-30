import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { splitName } from "./ai-log.ts";

// Everything about a past paper is in one folder, library/PPQs/<course>/<title>:
//   <title> - Questions.pdf, <title> - Solutions.pdf and <title> - My answers.pdf
//   Marking.typ, Reflection.typ, Upsolved.txt and Blitz.typ
//   Skeleton and My work, two folders for a Haskell January test
// The PDFs keep the paper's name, because they are also attached to chats and opened on their own.

export type PaperName = { course: string; title: string };

// Use only a paper resolved from the local catalogue, never a path submitted by the browser.
export const paperFolder = (root: string, paper: PaperName) => path.join(root, "PPQs", paper.course, paper.title);
export const paperFile = (root: string, paper: PaperName, name: string) => path.join(paperFolder(root, paper), name);

const visible = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith(".")) : []);
const is = (kind: "isFile" | "isDirectory", dir: string) => visible(dir).filter((f) => statSync(path.join(dir, f), { throwIfNoEntry: false })?.[kind]());
export const foldersIn = (dir: string) => is("isDirectory", dir);

/** Removes a folder that holds nothing, or nothing but the file Finder leaves everywhere. */
function removeEmpty(dir: string) {
  if (existsSync(dir) && readdirSync(dir).every((f) => f === ".DS_Store")) rmSync(dir, { recursive: true });
}

/** Puts what lies loose into the folder of its paper: PDFs dropped in a course's folder, and files from before 27 December 2026, when marks,
 *  reflections and Haskell work had folders of their own. Moving keeps a file's day, which is the day a paper was marked.
 *  Nothing is replaced: if the paper has that file already, the loose one stays where it is. */
export function tidyPapers(root: string) {
  const ppqs = path.join(root, "PPQs");
  const move = (from: string, paper: PaperName, name: string) => {
    const to = paperFile(root, paper, name);
    if (existsSync(to)) return;
    mkdirSync(path.dirname(to), { recursive: true });
    renameSync(from, to);
  };

  for (const course of foldersIn(ppqs)) {
    const dir = path.join(ppqs, course);
    for (const f of is("isFile", dir)) if (/\.(pdf|typ|md|txt|tex)$/i.test(f)) move(path.join(dir, f), { course, title: splitName(f).title }, f);
  }
  for (const [old, name] of [["Marking", "Marking"], ["Upsolved", "Upsolved"], ["Reflections", "Reflection"]]) {
    for (const course of foldersIn(path.join(root, old))) {
      const dir = path.join(root, old, course);
      for (const f of is("isFile", dir)) if (/\.(typ|md|txt)$/.test(f)) move(path.join(dir, f), { course, title: path.parse(f).name }, name + path.extname(f));
      removeEmpty(dir);
    }
    removeEmpty(path.join(root, old));
  }
  for (const [old, name] of [["Skeletons", "Skeleton"], ["My work", "My work"]]) {
    const dir = path.join(ppqs, "Haskell", old);
    for (const year of foldersIn(dir)) if (/^\d{4}$/.test(year)) move(path.join(dir, year), { course: "Haskell", title: `${year} Haskell January Test` }, name);
    removeEmpty(dir);
  }
}
