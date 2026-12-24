/** One row of /arch. `words` is everything it can be found by, in lower case. */
export type Entry = {
  code: string; title: string; unit: string; unitTitle: string; source: string; words: string;
  points: string; required: boolean; solved: boolean; hint: number | null; // the furthest hint opened, in %
};

export function matches({ words }: Pick<Entry, "code" | "words">, query: string): boolean {
  return query.toLowerCase().split(/\s+/).every((word) => words.includes(word));
}
