import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { paperFile, type PaperName } from "./paper-files.ts";

// Use only a paper resolved from the local catalogue, never a path submitted by the browser.
const reflectionPath = (root: string, paper: PaperName) => paperFile(root, paper, "Reflection.typ");

export function readReflection(root: string, paper: PaperName) {
  try {
    return readFileSync(reflectionPath(root, paper), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
}

export function writeReflection(root: string, paper: PaperName, original: string, text: string) {
  const file = reflectionPath(root, paper);
  if (readReflection(root, paper) !== original) {
    return "This reflection has changed elsewhere. Copy your draft, then reload to see the latest version.";
  }
  if (!text.trim()) {
    rmSync(file, { force: true });
    return null;
  }
  const folder = path.dirname(file);
  mkdirSync(folder, { recursive: true });
  const tmp = path.join(folder, "." + randomUUID() + ".tmp");
  try {
    writeFileSync(tmp, text, { flag: "wx", mode: 0o600 });
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
  return null;
}
