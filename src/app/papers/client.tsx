"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { parseMark, percent, type Mark } from "@/lib/paper-marks";

/** Marking happens in another app, so look for a new mark when I come back to this window. */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);
  return null;
}

const shown = (m: Mark | null) => (m ? String(m.score) : "");

/** One paper: type the mark, and it saves on Enter or when you leave the box. */
export function MarkBox({ name, label, total, mark, href, solutions, save }: {
  name: string; label: string; total: number | null; mark: Mark | null; href?: string; solutions?: string;
  save: (text: string) => Promise<string | null>;
}) {
  const [saved, setSaved] = useState(mark);
  const [text, setText] = useState(shown(mark));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  // The marking AI can change the mark while this page is open. What I am typing stays.
  const [given, setGiven] = useState(mark);
  if (given?.score !== mark?.score || given?.total !== mark?.total) {
    setGiven(mark);
    setSaved(mark);
    if (text === shown(saved)) setText(shown(mark));
  }
  const outOf = saved?.total ?? total, whole = /[/%]/.test(text);

  function commit() {
    if (text.trim() === shown(saved)) return setError(null);
    const next = parseMark(text, outOf);
    if (next && "error" in next) return setError(next.error);
    const before = saved;
    setError(null);
    setSaved(next);
    setText(shown(next));
    start(async () => {
      const problem = await save(next ? `${next.score}/${next.total}` : "").catch(() => "Not saved. Is the site still running?");
      if (problem) { setSaved(before); setText(text); setError(problem); }
    });
  }

  return (
    <form className={`mark${saved ? " done" : ""}${error ? " bad" : ""}`} aria-busy={pending}
      onSubmit={(e) => { e.preventDefault(); input.current?.blur(); }}>
      <div className="mark-top">
        {href ? <Link className="mark-open" href={href} aria-label={name}>{label}</Link> : <span>{label}</span>}
        {solutions && <a className="mark-sols" href={solutions} target="_blank" aria-label={`${name} solutions`}>Sols</a>}
      </div>
      <label className="mark-field">
        <input ref={input} type="text" inputMode="decimal" autoComplete="off" maxLength={12} value={text} placeholder="–"
          aria-label={`Mark for ${name}`} aria-invalid={!!error} onFocus={(e) => e.target.select()}
          onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Escape") { setText(shown(saved)); setError(null); } }} />
        {outOf && !whole && <span>/{outOf}</span>}
      </label>
      {error ? <div className="mark-error" role="alert">{error}</div> : (
        <div className="mark-pct">
          <div className="mark-bar"><i style={{ width: `${saved ? percent(saved) : 0}%` }} /></div>
          {saved && <span>{percent(saved)}%</span>}
        </div>
      )}
    </form>
  );
}

export function AddScript({ save }: { save: (form: FormData) => Promise<string | null> }) {
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const photos = files.some(file => file.type.startsWith("image/"));
  return (
    <details className="add-script small">
      <summary>Add my script</summary>
      <form onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        for (const file of files) data.append("pages", file);
        setError(null);
        start(async () => {
          const problem = await save(data).catch(() => "Upload failed. Check the site is running and the files total less than 80 MB.");
          if (problem) setError(problem);
          else router.refresh();
        });
      }}>
        <p>Choose one PDF or photos in filename order, up to 80 MB. A copy stays on this computer beside the paper.</p>
        <input type="file" multiple required aria-label="Exam script" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
          disabled={pending} onChange={event => {
            setError(null);
            setFiles(Array.from(event.target.files ?? []).sort((a,b) => a.name.localeCompare(b.name, "en", { numeric: true })));
          }} />
        {photos && <>
          <ol>{files.map((file, i) => <li key={i}>{file.name}</li>)}</ol>
          <label>Rotate all photos <select name="rotation" disabled={pending}>
            <option value="0">Keep orientation</option><option value="270">90° left</option>
            <option value="90">90° right</option><option value="180">180°</option>
          </select></label>
        </>}
        <button type="submit" className="btn sm" disabled={!files.length || pending}>{pending ? "Saving…" : "Save script"}</button>
        {error && <p role="alert" className="mark-error">{error}</p>}
      </form>
    </details>
  );
}

export function PaperReflection({ text, save, children }: {
  text: string;
  save: (original: string, text: string) => Promise<string | null>;
  children: React.ReactNode;
}) {
  const [draft, setDraft] = useState<{ original: string; value: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState("");
  const dirty = draft !== null && draft.value !== draft.original;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <section className="paper-reflection" aria-labelledby="reflection-title">
      <div className="row spread">
        <h2 id="reflection-title">My reflections</h2>
        {!draft && <button type="button" className="btn sm out" onClick={() => {
          setDraft({ original: text, value: text });
          setStatus("");
        }}>{text ? "Edit reflection" : "Write a reflection"}</button>}
      </div>
      {draft ? (
        <form onSubmit={event => {
          event.preventDefault();
          if (pending || !dirty) return;
          setError(null);
          start(async () => {
            const problem = await save(draft.original, draft.value).catch(() => "Could not save on this computer. Your draft is still here.");
            if (problem) return setError(problem);
            setStatus(draft.value.trim() ? "Saved on this computer" : "Reflection cleared");
            setDraft(null);
          });
        }}>
          <textarea autoFocus aria-labelledby="reflection-title" rows={6} value={draft.value} readOnly={pending}
            placeholder="What went well? Where did I get stuck? What will I do differently next time?"
            onChange={event => setDraft({ ...draft, value: event.target.value })}
            onKeyDown={event => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && draft.value.trim()) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="row">
            <button className="btn sm" disabled={pending || !dirty || (!draft.original && !draft.value.trim())}>
              {pending ? "Saving…" : draft.value.trim() || !draft.original ? "Save reflection" : "Clear reflection"}
            </button>
            <button className="btn sm out" type="button" disabled={pending} onClick={() => { setError(null); setDraft(null); }}>Cancel</button>
            <span className="small muted">⌘ or Ctrl Enter to save · Typst, with maths like $epsilon/2$</span>
          </div>
          {error && <p className="mark-error" role="alert">{error}</p>}
        </form>
      ) : text ? children : <p className="small muted">What would you do differently next time?</p>}
      <span className="small muted" role="status">{status}</span>
    </section>
  );
}
