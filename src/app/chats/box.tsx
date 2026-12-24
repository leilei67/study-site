"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { compressImage } from "@/lib/compress";

/** Message box of a chat. Photos are shrunk first; PDFs (for example from an iPad) go as they are. */
export function ChatBox({ action, placeholder }: { action: (prev: string | null, form: FormData) => Promise<string | null>; placeholder: string }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  // The text is cleared only once the message is saved, so nothing typed is lost when it is refused.
  const [error, run, pending] = useActionState(async (prev: string | null, form: FormData) => {
    const problem = await action(prev, form);
    if (!problem) { setText(""); if (picker.current) picker.current.value = ""; }
    return problem;
  }, null);

  async function send() {
    if (pending) return;
    const form = new FormData();
    form.set("text", text);
    try {
      for (const f of picker.current?.files ?? []) form.append("files", f.type.startsWith("image/") ? await compressImage(f) : f);
    } catch (e) {
      return setProblem((e as Error).message);
    }
    setProblem(null);
    startTransition(() => run(form));
  }

  return (
    <form className="chatbox" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Message" maxLength={6000}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); }} />
      <div className="row spread">
        <input ref={picker} type="file" accept="image/*,application/pdf" multiple aria-label="Photos or PDFs of your working" />
        <button className="btn" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
      </div>
      {(problem ?? error) && <div className="flash err" role="alert">{problem ?? error}</div>}
    </form>
  );
}

/** Opens a card in Anki, or says why it cannot. */
export function AnkiButton({ action }: { action: () => Promise<string | null> }) {
  const [error, run, pending] = useActionState(action, null);
  return <form action={run} className="inline"><button className="linklike" disabled={pending}>Anki card</button>{error && <span role="alert"> {error}</span>}</form>;
}
