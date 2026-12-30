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

// Walk only the fixed paths from the starter manifest. Never follow a linked subdirectory.
function workPath(folder: string, name: string, create = false) {
  let dir = folder;
  for (const part of name.split("/").slice(0, -1)) {
    dir = path.join(dir, part);
    if (create && !stat(dir)) mkdirSync(dir);
    if (!stat(dir)?.isDirectory()) return null;
  }
  return path.join(folder, name);
}

// Seed only missing files. Reopening a folder must never reset a student's work.
export function prepareWork(starter: Starter) {
  if (starter.missing.length) throw new Error("The original files are incomplete.");
  const folder = workFolder(starter, true);
  if (!folder) throw new Error("Invalid Haskell work folder.");
  for (const file of starter.bundle) {
    const to = workPath(folder, file.name, true);
    if (!to) throw new Error("Invalid Haskell test folder.");
    const existing = stat(to);
    if (!existing) copyFileSync(file.path, to, constants.COPYFILE_EXCL);
    else if (!existing.isFile() || existing.nlink !== 1) throw new Error("Expected an independent working copy.");
  }
  return folder;
}

export function readWork(starter: Starter) {
  const folder = workFolder(starter);
  if (!folder) return null;
  const modules = [];
  for (const name of starter.editable) {
    const file = workPath(folder, name);
    const info = file && stat(file);
    if (!file || !info || !info.isFile() || info.nlink !== 1) return null;
    modules.push({ name, file, text: readFileSync(file, "utf8") });
  }
  const changed = starter.files.some(f => {
    if (!f.name.endsWith(".hs") || starter.missing.includes(f.name)) return false;
    const copy = workPath(folder, f.name);
    return copy && stat(copy)?.isFile() && readFileSync(copy, "utf8") !== readFileSync(f.path, "utf8");
  });
  return { folder, ...modules[0], modules, changed };
}

export function writeWork(starter: Starter, original: string, text: string, name = starter.main) {
  const work = readWork(starter)?.modules.find(m => m.name === name);
  if (!work) return "Your working file is unavailable. Check your work folder.";
  if (work.text !== original) return "The file changed elsewhere. Copy your draft before reloading the saved version.";
  const temp = path.join(path.dirname(work.file), "." + randomUUID() + ".tmp");
  try {
    writeFileSync(temp, text, { flag: "wx", mode: 0o600 });
    renameSync(temp, work.file);
  } finally {
    rmSync(temp, { force: true });
  }
  return null;
}
