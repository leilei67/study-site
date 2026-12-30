import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { paperFile, type PaperName } from "./paper-files.ts";
import { readMarking, withMark } from "./paper-marking.ts";
import type { Mark } from "./paper-marks.ts";

// A blitz is a Haskell paper done against the clock: BLITZ_GOAL percent of the marks in under half the time. Its file is written like Marking.typ and kept apart
// from it, so that a blitz never replaces a real mark. Use only a paper resolved from the local catalogue, never a path submitted by the browser.
export const blitzPath = (root: string, paper: PaperName) => paperFile(root, paper, "Blitz.typ");

/** Only Haskell papers can be blitzed. A Blitz.typ beside any other paper is ignored. */
export const canBlitz = (paper: PaperName) => paper.course === "Haskell";

const read = (file: string) => {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
};

/** What I got on a past paper in a blitz, and the marker's report on it. The mark is in no average, and earns half the ♠ (paperSpades). */
export const readBlitz = (root: string, paper: PaperName) => readMarking(canBlitz(paper) ? read(blitzPath(root, paper)) : "");

/** Saves the mark, or removes it. The report stays. */
export function writeBlitz(root: string, paper: PaperName, mark: Mark | null) {
  const file = blitzPath(root, paper), text = withMark(read(file), mark);
  if (!text) return rmSync(file, { force: true });
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}
