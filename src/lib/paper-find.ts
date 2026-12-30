// Which past paper a typed name means. Plain functions, so /api/marking and the tests share them.
import { chatName } from "./paper-marks.ts";

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Every paper that has all the words of `asked`, in any order. The start of a word is enough: "Analysis 2024 Jan", "calc 2026 midterm".
 *  A paper's full name or chat name finds that paper alone, even when a longer name contains it. */
export function findPapers<T extends { course: string; title: string }>(asked: string, papers: T[]): T[] {
  const wanted = words(asked), names = (p: T) => [`${p.course}/${p.title}`, chatName(p.course, p.title)];
  const exact = papers.filter((p) => names(p).some((name) => words(name).join(" ") === wanted.join(" ")));
  if (exact.length === 1) return exact;
  return papers.filter((p) => {
    const text = names(p).join(" "), has = words(`${text} ${text.replaceAll("-", "")}`); // "Mid-term" is also "midterm"
    return wanted.every((w) => has.some((h) => h.startsWith(w)));
  });
}
