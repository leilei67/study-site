import "server-only";
import { connect } from "node:net";
import { homedir } from "node:os";
import path from "node:path";
import type { NoteCard } from "./note-cards";
import { WINDOWS } from "./platform";

// Anki on this computer, through the AnkiConnect add-on. Only looks things up and opens cards; never changes one.
async function anki<T>(action: string, params: object): Promise<T> {
  const res = await fetch("http://127.0.0.1:8765", { method: "POST", body: JSON.stringify({ action, version: 6, params }), signal: AbortSignal.timeout(2000), cache: "no-store" });
  const { result, error } = (await res.json()) as { result: T; error: string | null };
  if (error) throw new Error(error);
  return result;
}

const query = (c: NoteCard) => `"note:Lecture Note" "Number:${c.num}" "Kind:${c.kind}" "PDF:${c.pdf}*"`;

// The lecture_notes add-on listens here while Anki is open (SOCKET in its __init__.py). Python on Windows has no such sockets, so there the card browser opens.
const NOTES_VIEW = path.join(homedir(), ".cache", "lecture-flashcards", "anki.sock");
/** Asks the add-on to open its notes view at the card. False if it is not listening or does not have the card. */
function openInNotesView(c: NoteCard): Promise<boolean> {
  if (WINDOWS) return Promise.resolve(false);
  return new Promise((resolve) => {
    let said = "";
    const socket = connect(NOTES_VIEW, () => socket.write(`${c.deck.split("::")[0]}|${c.id}\n`));
    socket.setEncoding("utf8").setTimeout(5000, () => socket.destroy());
    socket.on("data", (text) => { said += text; }).on("error", () => resolve(false)).on("close", () => resolve(said.trim() === "ok"));
  });
}

/** Opens a card in Anki: in the notes view, with its graph, related results and PDF page, or else in the card browser. Returns what went wrong, or null. */
export async function openCard(c: NoteCard): Promise<string | null> {
  if (await openInNotesView(c)) return null;
  try {
    return (await anki<number[]>("guiBrowse", { query: query(c) })).length ? null : `${c.id} is not in Anki.`;
  } catch {
    return "Open Anki first (with the AnkiConnect add-on).";
  }
}

/** How each card is doing: "new", "learning", "known" or "forgotten 3 times". Empty when Anki is closed. */
export async function cardStates(cards: NoteCard[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    await Promise.all(cards.map(async (c) => {
      const ids = await anki<number[]>("findCards", { query: query(c) });
      if (!ids.length) return;
      const info = await anki<{ reps: number; lapses: number; interval: number }[]>("cardsInfo", { cards: ids });
      const lapses = Math.max(...info.map((x) => x.lapses));
      out.set(c.id, info.every((x) => !x.reps) ? "new" : lapses ? `forgotten ${lapses} time${lapses > 1 ? "s" : ""}` : info.every((x) => x.interval >= 21) ? "known" : "learning");
    }));
  } catch { /* the tutor works without Anki */ }
  return out;
}

/** The lecture-note cards I forgot most, e.g. "Thm 5.35 (Analysis 1), 3 times". Empty when Anki is closed. */
export async function forgottenCards(): Promise<string[]> {
  try {
    const ids = await anki<number[]>("findCards", { query: '"note:Lecture Note" prop:lapses>=2' });
    const info = await anki<{ lapses: number; fields: Record<string, { value: string }> }[]>("cardsInfo", { cards: ids.slice(0, 200) });
    const field = (c: (typeof info)[number], name: string) => c.fields[name]?.value ?? "";
    return info.sort((a, b) => b.lapses - a.lapses).slice(0, 20)
      .map((c) => `${field(c, "Kind")} ${field(c, "Number")} (${field(c, "PDF").replace(/^_|\.pdf.*$/g, "")}), ${c.lapses} times`);
  } catch {
    return [];
  }
}
