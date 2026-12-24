"use client";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState } from "react";
import { compressImage } from "@/lib/compress";

type Action = (prev: string | null, form: FormData) => Promise<string | null>;

/** Shown while Claude works: reloads the page's data every few seconds until the job is done. */
export function Working({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [router]);
  return <div className="card soft" role="status">⏳ {children}</div>;
}

/** Uploads files. Photos are shrunk first; PDFs go as they are. */
export function FileForm({ action, name, accept, multiple = false, label, button }: {
  action: Action; name: string; accept: string; multiple?: boolean; label: string; button: string;
}) {
  const [error, run, pending] = useActionState(action, null);
  const [problem, setProblem] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const form = new FormData();
    try {
      for (const f of new FormData(el).getAll(name)) {
        if (f instanceof File && f.size) form.append(name, f.type.startsWith("image/") ? await compressImage(f) : f);
      }
    } catch (err) {
      return setProblem((err as Error).message);
    }
    setProblem(null);
    el.reset();
    startTransition(() => run(form));
  }
  return (
    <form onSubmit={onSubmit} className="row">
      <input type="file" name={name} accept={accept} multiple={multiple} required aria-label={label} />
      <button className="btn sm" disabled={pending}>{pending ? "Saving…" : button}</button>
      {(problem ?? error) && <div className="flash err">{problem ?? error}</div>}
    </form>
  );
}

/** A delete button that asks first. */
export function Delete({ action, what }: { action: () => Promise<void>; what: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(`Delete ${what}? This cannot be undone.`)) e.preventDefault(); }}>
      <button className="btn sm out danger">Delete</button>
    </form>
  );
}

/** Copies a message for an AI outside this site, and shows it on request. */
export function CopyPrompt({ text, label, hint, done, children }: { text: string; label: string; hint: string; done: string; children?: React.ReactNode }) {
  const [note, setNote] = useState("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setNote(done), () => setNote("Not copied. Open the prompt below and copy it from there."));
  return (
    <>
      <div className="row"><button type="button" className="btn" onClick={copy}>{label}</button>{children}</div>
      <p className="small muted" role="status">{note || hint}</p>
      <details className="copy-prompt small"><summary>Show the prompt</summary><pre className="code">{text}</pre></details>
    </>
  );
}

/** The same as a small button, for a table row. */
export function CopySmall({ text, label }: { text: string; label: string }) {
  const [note, setNote] = useState("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setNote("Copied ✓"), () => setNote("Not copied, try again"));
  return <button type="button" className="btn sm out nowrap" aria-live="polite" onClick={copy} onBlur={() => setNote("")}>{note || label}</button>;
}
