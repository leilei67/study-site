import "server-only";
import { splitName } from "./ai-log";
import { findExample, findProblem, getUnit } from "./content";
import { unitFrom } from "./context";
import { placeOfPaper } from "./study-days";
import { LEFT, OPENED, SOLUTIONS, type Sign } from "./study-time";

// What a page or file says about my studying, for noteStudy in study-days.ts.
export type Seen = [place: string, sign?: Sign];

/** Opening a file of the study folder, by its path there. */
export function signOfFile(parts: string[]): Seen {
  const { title, role } = splitName(parts.at(-1)!), paper = { course: parts[1], title }, unit = unitFrom(paper)?.code;
  // Solutions end the work on a past paper. Those of a sheet do not: I may look at one question and go on with the next.
  const sign = parts[0] === "Notes" ? undefined : role === "Questions" ? OPENED : role === "Solutions" && !unit ? SOLUTIONS : undefined;
  return [unit ?? placeOfPaper(paper), sign];
}

/**
 * Being active on a study page, or leaving it. A past paper I leave is still open: I may be writing on paper or in my
 * editor, so coming back to it says more than leaving it.
 */
export function signOf(path: string, left: boolean): Seen {
  const [page, a = "", b = "", ...rest] = path.split("/").slice(1).map(decodeURIComponent);
  if (page === "files") { const [place, sign] = signOfFile([b, ...rest]); return left ? [place] : [place, sign]; }
  if (page === "papers") return [placeOfPaper({ course: a, title: b })];
  const place = (page === "arch" ? (findProblem(a) ?? findExample(a))?.unit : page === "chats" ? null : getUnit(a))?.code ?? "";
  return left ? [place, LEFT] : page === "pdf" ? [place, OPENED] : [place];
}
