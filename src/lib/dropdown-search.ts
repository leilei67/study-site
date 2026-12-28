export type Option = { value: string; label: string; group?: string };
export type Found = Option & { marks: number[] };

/** Every word typed is in the label or its group, in any order. */
function byWords({ label, group = "" }: Option, words: string[]) {
  const marks: number[] = [];
  for (const word of words) {
    const at = label.toLowerCase().indexOf(word);
    if (at >= 0) marks.push(...Array.from({ length: word.length }, (_, i) => at + i));
    else if (!group.toLowerCase().includes(word)) return null;
  }
  return marks;
}

/** The letters typed are in the label in that order, with others between them: "hl4" finds "Haskell, Lab 4". */
function byLetters({ label }: Option, words: string[]) {
  const marks: number[] = [];
  for (const letter of words.join("")) {
    const at = label.toLowerCase().indexOf(letter, (marks.at(-1) ?? -1) + 1);
    if (at < 0) return null;
    marks.push(at);
  }
  return marks;
}

/** The options that fit what was typed, in their own order, and which letters of each label to mark. Loose matches show only when no option has the words. */
export function search(options: Option[], typed: string): Found[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const fit = (find: typeof byWords) => options.flatMap((o) => { const marks = find(o, words); return marks ? [{ ...o, marks }] : []; });
  const found = fit(byWords);
  return found.length ? found : fit(byLetters);
}
