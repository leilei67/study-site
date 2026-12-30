"use client";
import { useActionState, useState } from "react";

type Action = (prev: string | null, form: FormData) => Promise<string | null>;

export function LinkForm({ action, children }: { action: Action; children?: React.ReactNode }) {
  const [error, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="stack">
      <label>Link to the chat<input type="text" inputMode="url" name="link" required placeholder="https://chatgpt.com/c/… or https://claude.ai/chat/…" /></label>
      <label>Name<input type="text" name="title" maxLength={200} placeholder="Sheet 5, question 3" /></label>
      {children}
      {error && <div className="flash err">{error}</div>}
      <div><button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save chat"}</button></div>
    </form>
  );
}

const SITES = [["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"]] as const;

/** Copies text from this site. The clipboard gets a promise, because Safari only allows copying at the moment of the click. */
function copyFrom(url: string): Promise<void> {
  const text = fetch(url).then((r) => { if (!r.ok) throw new Error("The text could not be made."); return r.blob(); });
  return navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
}
type About = { id: string; question?: string };
const contextUrl = ({ id, question }: About, files = false) =>
  `/api/context/${id}?${new URLSearchParams({ ...(question ? { question } : {}), ...(files ? { files: "1" } : {}) })}`;

/** Copies a short message for a chat that can open files on this computer: the chat's name and where the sheet, hints and solutions are. */
export function CopyProject({ short, ...about }: About & { short?: boolean }) {
  const name = short ? "Copy prompt" : "Copy project prompt", [label, setLabel] = useState(name);
  const copy = () => copyFrom(contextUrl(about, true)).then(() => setLabel("Copied ✓"), () => setLabel("Not copied, try again"));
  return <button type="button" className={`btn sm${short ? " out nowrap" : ""}`} aria-live="polite" onClick={copy} onBlur={() => setLabel(name)}>{label}</button>;
}

/** Copies everything an AI needs for a unit, or one question of it, then opens a new chat to paste it into. */
export function AskElsewhere({ id, question }: About) {
  const [note, setNote] = useState("");
  async function copy(site?: (typeof SITES)[number]) {
    try {
      await copyFrom(contextUrl({ id, question }));
      setNote(site ? `Copied. Paste it as your first message in ${site[0]}, then add your working.` : "Copied. Paste it as your first message.");
      if (site) window.open(site[1], "_blank", "noopener");
    } catch (e) {
      setNote(`Not copied: ${(e as Error).message}`);
    }
  }
  return (
    <>
      <div className="row"><CopyProject id={id} question={question} /><span className="small muted">For a project on this computer: the chat name and the file paths.</span></div>
      <div className="row ask-sites">
        {SITES.map((s) => <button key={s[0]} className="btn sm out" onClick={() => copy(s)}>Ask {s[0]}</button>)}
        <button className="btn sm out" onClick={() => copy()}>Copy context only</button>
      </div>
      <p className="small muted" role="status">{note || `For the websites: copies the ${question ? "question, its hints and solution" : "whole unit with hints and solutions"}, matching notes and Anki cards, what I know and how to teach me. Paste it into the new chat. It can contain solutions, so do not read it.`}</p>
    </>
  );
}
