import { randomUUID } from "node:crypto";
import { constants, copyFileSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { haskellStarter } from "./haskell-starter.ts";

type Starter = NonNullable<ReturnType<typeof haskellStarter>>;
const stat = (file: string) => lstatSync(file, { throwIfNoEntry: false });

function workFolder(starter: Starter, create = false) {
  const folder = path.join(path.dirname(starter.spec), "My work");
  if (create && !stat(folder)) mkdirSync(folder);
  return stat(folder)?.isDirectory() ? folder : null;
}

// Seed only missing files. Reopening a folder must never reset a student's work.
export function prepareWork(starter: Starter) {
  if (starter.missing.length) throw new Error("The original files are incomplete.");
  const folder = workFolder(starter, true);
  if (!folder) throw new Error("Invalid Haskell work folder.");
  for (const file of [{ name: "spec.pdf", path: starter.spec }, ...starter.files]) {
    const to = path.join(folder, file.name);
    const existing = stat(to);
    if (!existing) copyFileSync(file.path, to, constants.COPYFILE_EXCL);
    else if (!existing.isFile() || existing.nlink !== 1) throw new Error("Expected an independent working copy.");
  }
  return folder;
}

export function readWork(starter: Starter) {
  const folder = workFolder(starter);
  if (!folder) return null;
  const file = path.join(folder, starter.main), info = stat(file);
  if (!info?.isFile() || info.nlink !== 1) return null;
  const text = readFileSync(file, "utf8");
  const changed = starter.files.some(f => {
    if (!f.name.endsWith(".hs") || starter.missing.includes(f.name)) return false;
    const copy = path.join(folder, f.name);
    return stat(copy)?.isFile() && readFileSync(copy, "utf8") !== readFileSync(f.path, "utf8");
  });
  return { folder, file, text, changed };
}

export function writeWork(starter: Starter, original: string, text: string) {
  const work = readWork(starter);
  if (!work) return "Your working file is unavailable. Check your folder in Finder.";
  if (work.text !== original) return "The file changed elsewhere. Copy your draft before reloading the saved version.";
  const temp = path.join(work.folder, "." + randomUUID() + ".tmp");
  try {
    writeFileSync(temp, text, { flag: "wx", mode: 0o600 });
    renameSync(temp, work.file);
  } finally {
    rmSync(temp, { force: true });
  }
  return null;
}
