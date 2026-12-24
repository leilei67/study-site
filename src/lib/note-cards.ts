// Lecture-note results as written in the card files of the lecture-flashcards skill. Pure functions, no files here.

/** One card as written in its file: HTML with $typst$ maths and [[links]]. */
export type CardSource = { name: string; prompt: string; stmt: string };
export type NoteCard = { id: string; kind: string; num: string; name: string; page: number; pdf: string; deck: string; text: string; proof: string; mine: string; parts: CardSource[] };

const SHORT: Record<string, string> = {
  Definition: "Def", Proposition: "Prop", Theorem: "Thm", Lemma: "Lemma", Corollary: "Cor", Example: "Ex", Remark: "Remark", Note: "Note", Mistake: "Mistake",
};
const plain = (s: string) => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/<br>|<\/li>/g, " ").replace(/<\/?[a-z][a-z0-9]*(\s[^<>]*)?>/gi, "").replace(/\s+/g, " ").trim();

/** Every numbered result of one card file. Cards that split one numbered item are joined. */
export function parseCards(source: string): NoteCard[] {
  const pdf = source.match(/^PDF = "([^"]+)"/m)?.[1] ?? "", deck = source.match(/^DECK = "([^"]+)"/m)?.[1] ?? "";
  const out = new Map<string, NoteCard>();
  for (const card of source.split(/^dict\(/m).slice(1)) {
    const raw = (key: string) => card.match(new RegExp(`\\b${key}=r?"""([\\s\\S]*?)"""`))?.[1] ?? card.match(new RegExp(`\\b${key}=r?"([^"\\n]*)"`))?.[1] ?? "";
    const field = (key: string) => plain(raw(key));
    const num = field("num"), kind = field("kind"), short = SHORT[kind];
    if (!num || !short) continue;
    const id = `${short} ${num}`, before = out.get(id);
    const text = [field("prompt"), field("stmt")].filter(Boolean).join(" ");
    const parts = [...(before?.parts ?? []), { name: raw("name"), prompt: raw("prompt"), stmt: raw("stmt") }];
    if (before) out.set(id, { ...before, parts, text: `${before.text} ${text}`, proof: `${before.proof} ${field("proof")}`.trim(), mine: `${before.mine} ${field("notes")}`.trim() });
    else out.set(id, { id, kind, num, name: field("name"), page: Number(card.match(/\bpage=(\d+)/)?.[1] ?? 0), pdf, deck, text, proof: field("proof"), mine: field("notes"), parts });
  }
  return [...out.values()];
}

const words = (s: string) => new Set(s.toLowerCase().match(/[a-zé–]{4,}/g) ?? []);

/** The results that share the most telling words with `query`. One named by its number ("Theorem 5.35") comes first. */
export function closest(cards: NoteCard[], query: string, n: number): NoteCard[] {
  const about = cards.map((c) => words(`${c.name} ${c.text}`)), seen = new Map<string, number>();
  for (const set of about) for (const w of set) seen.set(w, (seen.get(w) ?? 0) + 1);
  const wanted = [...words(query)].filter((w) => seen.has(w));
  const named = new Set([...query.matchAll(/\b([a-z]+)\.?\s+(\d+\.\d+)\b/gi)].map((m) => `${m[1].slice(0, 2)} ${m[2]}`.toLowerCase()));
  const isNamed = (c: NoteCard) => named.has(`${c.kind.slice(0, 2)} ${c.num}`.toLowerCase()) || named.has(`${c.id.slice(0, 2)} ${c.num}`.toLowerCase());
  return cards.map((c, i) => ({ c, score: (isNamed(c) ? 1000 : 0)
    + wanted.reduce((s, w) => s + (about[i].has(w) ? Math.log(1 + cards.length / seen.get(w)!) : 0), 0) / Math.sqrt(8 + about[i].size) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, n).map((x) => x.c);
}

export const CITATION = /\[\[([^\][]{2,40})\]\]/g;
/** The results a text cites as [[Thm 5.35]]; anything that is not in the notes is ignored. */
export function citedIn(text: string, cards: NoteCard[]): NoteCard[] {
  const ids = new Set([...text.matchAll(CITATION)].map((m) => m[1].trim()));
  return cards.filter((c) => ids.has(c.id));
}

/** A link to a result. Hovering it shows the statement and clicking it opens the card in Anki (components/note-popover.tsx); as a plain link it opens the notes. */
export const noteLink = (course: string, c: NoteCard, label: string = c.id) =>
  `<a class="note-ref" href="/notes/${course}#page=${c.page}" target="_blank" data-course="${course}" data-note="${c.id}">${label}</a>`;

/** The result that "Def 18.5", "Theorem 20.2" or "Lem 4.5" names. The kind must match: "Example 2.1" can be an example of the handout itself. */
export function namedCard(cards: NoteCard[], ref: string): NoteCard | undefined {
  const [, kind, num] = ref.match(/^\s*([a-z]{2})[a-z]*\.?\s*([\d.]+)\s*$/i) ?? [];
  return kind && cards.find((c) => c.num === num && c.kind.slice(0, 2).toLowerCase() === kind.toLowerCase()) || undefined;
}

// Skips links, buttons, code, tags and LaTeX.
const REFERENCE = /<(a|button|code|pre)\b[^>]*>[\s\S]*?<\/\1>|<[^>]+>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\b((?:Def(?:inition)?|Thr?m|Theorem|Prop(?:osition)?|Lem(?:ma)?|Cor(?:ollary)?|Ex(?:ample)?|Rem(?:ark)?|Note|Mistake)\.?\s+\d+(?:\.\d+)+)\b/g;
/** Links every reference to a result in unit HTML; `course` is the folder name of the notes, e.g. "linear-algebra". */
export function linkNotes(html: string, course: string, cards: NoteCard[]): string {
  if (!cards.length) return html;
  return html.replace(REFERENCE, (all, _tag, ref?: string) => {
    const c = ref && namedCard(cards, ref);
    return c ? noteLink(course, c, all) : all;
  });
}
