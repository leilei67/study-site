import { rate, removeChat, retryReply, sendMessage } from "@/app/chats/actions";
import { ChatBox } from "@/app/chats/box";
import { Delete, Working } from "@/components/forms";
import { getChat, type ChatMessage } from "@/lib/chats";
import { citedIn, CITATION, noteLink, type NoteCard } from "@/lib/note-cards";
import { noteCards, slug } from "@/lib/notes";
import { renderMath } from "@/lib/rich";
import { textToHtml } from "@/lib/latex";
import { AnkiButton } from "@/app/chats/box";
import { showInAnki } from "@/app/chats/actions";
import type { Verdict } from "@/lib/schema";
import { LatexText } from "./ui";

const VERDICT: Record<Verdict, [string, string]> = { none: ["", ""], correct: ["Marked: correct", "ok"], gaps: ["Marked: gaps", "warn"], wrong: ["Marked: wrong", "req"] };
export function VerdictBadge({ v }: { v: Verdict | undefined }) {
  return v && v !== "none" ? <span className={`badge ${VERDICT[v][1]}`}>{VERDICT[v][0]}</span> : null;
}

const pageLink = (course: string, c: NoteCard) => `/notes/${slug(course)}#page=${c.page}`;

/** Results from my lecture notes, with their page and their Anki card. */
export function NoteLinks({ course, cards }: { course: string; cards: NoteCard[] }) {
  return (
    <ul className="note-links small">{cards.map((c) => (
      <li key={c.id}><b>{c.id}</b> {c.name} <a href={pageLink(course, c)} target="_blank">Notes p. {c.page}</a> · <AnkiButton action={showInAnki.bind(null, course, c.id)} /></li>
    ))}</ul>
  );
}

function Message({ m, course, cards }: { m: ChatMessage; course: string; cards: NoteCard[] }) {
  const cited = m.role === "assistant" ? citedIn(m.text, cards) : [];
  // Claude cites [[Thm 5.35]]. A result that is not in the notes stays plain text without a link.
  const html = renderMath(textToHtml(m.text)).replace(CITATION, (_all, id: string) => {
    const c = cited.find((x) => x.id === id.trim());
    return c ? noteLink(slug(course), c) : id;
  });
  const { transcript, verdict, approach, helped } = m.meta;
  return (
    <div className={`msg ${m.role}`}>
      {verdict !== "none" && <VerdictBadge v={verdict} />}
      {m.images.map((f) => (f.endsWith(".pdf")
        ? <a key={f} href={`/api/files/${f}`} target="_blank">📎 PDF</a>
        : <a key={f} href={`/api/files/${f}`} target="_blank"><img src={`/api/files/${f}`} alt="My working" /></a>))}
      {m.text && <div dangerouslySetInnerHTML={{ __html: html }} />}
      {cited.length > 0 && <NoteLinks course={course} cards={cited} />}
      {transcript && <details><summary className="small">What Claude read</summary><LatexText text={transcript} className="small" /></details>}
      {approach && (
        <div className="row small rate" role="group" aria-label="Did this explanation help?">
          {([[true, "This helped"], [false, "Didn’t help"]] as const).map(([ok, label]) => (
            <form key={label} action={rate.bind(null, m.id, ok)}>
              <button className={`btn sm ${helped === ok ? "" : "out"}`} aria-pressed={helped === ok}>{label}</button>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}

/** The one chat about a question. */
export async function QuestionChat({ id, course }: { id: string; course: string }) {
  const cards = noteCards(course);
  const found = await getChat(id);
  const job = found?.chat.job;
  return (
    <section className="card" id="chat">
      <p className="small muted" style={{ marginTop: 0 }}>
        Send your solution to get it marked, or ask for a nudge. Claude knows the hints and the solution but will not give them away.
      </p>
      <div className="chat" aria-live="polite">{found?.messages.map((m) => <Message key={m.id} m={m} course={course} cards={cards} />)}</div>
      {job === "running" && <Working>Claude is reading your message. You can leave this page.</Working>}
      {job === "error" && <div className="flash err">No reply: {found!.chat.jobError}
        <form action={async () => { "use server"; await retryReply(id); }}><button className="btn sm">Try again</button></form></div>}
      {job !== "running" && <ChatBox action={sendMessage.bind(null, id)} placeholder="My solution, where I am stuck, or what I tried. Maths in $…$." />}
      {found && job !== "running" && <Delete action={removeChat.bind(null, id)} what="this chat (what Claude learned about you stays)" />}
    </section>
  );
}
