import "server-only";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { cache } from "react";
import { namedCard, noteLink, parseCards, type NoteCard } from "./note-cards";

// My lecture notes, as the card files of the lecture-flashcards skill: <NOTES_DIR>/<course>/ch<N>_cards.py.
const NOTES_DIR = process.env.NOTES_DIR || path.resolve(process.cwd(), "..", "..", "JMC-Anki");
const CARD_FILE = /^ch\d+_cards\.py$/;
export const slug = (course: string) => course.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
const cardFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => CARD_FILE.test(f)) : []);

/** Course names that have lecture notes, e.g. "Linear algebra". */
export function noteCourses(): string[] {
  if (!existsSync(NOTES_DIR)) return [];
  return readdirSync(NOTES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && cardFiles(path.join(NOTES_DIR, d.name)).length)
    .map((d) => (d.name[0].toUpperCase() + d.name.slice(1)).replace(/-/g, " "));
}

/** Every result, example and past mistake in a course's cards. Read once per page. */
export const noteCards = cache((course: string): NoteCard[] => {
  const dir = path.join(NOTES_DIR, slug(course) || "-");
  return cardFiles(dir).flatMap((file) => parseCards(readFileSync(path.join(dir, file), "utf8")));
});

/** A file the cards use, from the media folder of any Anki profile. */
function mediaFile(name: string): string | null {
  const root = path.join(homedir(), "Library", "Application Support", "Anki2");
  const dirs = process.env.NOTES_PDF_DIR ? [process.env.NOTES_PDF_DIR]
    : existsSync(root) ? readdirSync(root).map((profile) => path.join(root, profile, "collection.media")) : [];
  return dirs.map((d) => path.join(d, name)).find((f) => existsSync(f)) ?? null;
}

/** The lecture-notes PDF, which the card decks keep in Anki's media folder. */
export function notesPdf(course: string): string | null {
  const name = path.basename(noteCards(course)[0]?.pdf ?? "");
  return name.endsWith(".pdf") ? mediaFile(name) : null;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Must match PREAMBLE in the lecture-flashcards skill's build_deck.py: a formula's picture is named after the hash of its source.
const PREAMBLE = `#set page(width: auto, height: auto, margin: 2pt, fill: none)
#set text(size: 18pt, fill: black, top-edge: "bounds", bottom-edge: "bounds")
`;
/** A Typst formula as the picture Anki shows for it, or its source if Anki has none. */
function formula(typst: string): string {
  const file = mediaFile(`typst-${createHash("sha256").update(PREAMBLE + typst).digest("hex")}.png`);
  if (!file) return `<code>${escape(typst)}</code>`;
  const png = readFileSync(file), em = (at: number) => png.readUInt32BE(at) / 48; // 2 pixels per CSS pixel, 24 of those per em
  return `<img src="data:image/png;base64,${png.toString("base64")}" alt="${escape(typst)}" style="width:${em(16)}em;height:${em(20)}em">`;
}

/** The statement of a result as HTML, with links to its page in the notes and its Anki card. */
export function noteHtml(course: string, id: string): string | null {
  const cards = noteCards(course), c = cards.find((x) => x.id === id), folder = slug(course);
  if (!c) return null;
  const html = (source: string) => source.replace(/\$\$([\s\S]+?)\$\$|\$([\s\S]+?)\$|\[\[(?:([^\]|]*)\|)?([^\]]*)\]\]/g, (_all, display, inline, label, ref) => {
    if (display) return `<div class="note-display">${formula(`$ ${display.trim()} $`)}</div>`;
    if (inline) return formula(`$${inline}$`);
    const to = namedCard(cards, ref);
    return to ? noteLink(folder, to, label || ref) : label || ref;
  });
  // A definition's prompt only asks for it; any other prompt holds the hypotheses or the task.
  const parts = c.parts.map((p) => (p.prompt && c.kind !== "Definition" ? `<div class="note-task">${html(p.prompt)}</div>` : "") + `<div>${html(p.stmt)}</div>`);
  return `<div><b>${c.kind} ${c.num}</b> ${c.parts.map((p) => html(p.name)).filter(Boolean).join(", ")}</div>${parts.join("")}` +
    `<div class="note-more"><a href="/notes/${folder}#page=${c.page}" target="_blank">Notes p. ${c.page} ↗</a>${noteLink(folder, c, "Open in Anki")}</div>`;
}
