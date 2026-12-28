import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { paperFile, type PaperName } from "./paper-files.ts";
import { readMarking, withMark } from "./paper-marking.ts";
import type { Mark } from "./paper-marks.ts";

// Kept apart from the marking file, which the marking AI replaces. Use only a paper resolved from the local catalogue, never a path submitted by the browser.
export const upsolvedPath = (root: string, paper: PaperName) => paperFile(root, paper, "Upsolved.txt");

/** What I would get on a past paper after going back to the questions I missed. It is in no average. */
export function readUpsolved(root: string, paper: PaperName): Mark | null {
  try {
    return readMarking(readFileSync(upsolvedPath(root, paper), "utf8")).mark;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export function writeUpsolved(root: string, paper: PaperName, mark: Mark | null) {
  const file = upsolvedPath(root, paper);
  if (!mark) return rmSync(file, { force: true });
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, withMark("", mark));
}
