"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { BLITZ_GOAL, parseMark, percent, type Mark } from "@/lib/paper-marks";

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

/** The small button that opens checkboxes for what the page shows. Each one saves as it is ticked. */
export function View({ groups, hidden, save }: {
  groups: { name: string; options: { key: string; label: string }[] }[]; hidden: string[];
  save: (key: string, shown: boolean) => Promise<void>;
}) {
  const [now, change] = useOptimistic(hidden, (keys, { key, shown }: { key: string; shown: boolean }) => [...keys.filter((k) => k !== key), ...(shown ? [] : [key])]);
  const [, start] = useTransition();
  return (
    <>
      <button type="button" className="btn sm out nowrap papers-view-button" popoverTarget="papers-view">View</button>
      <div id="papers-view" popover="auto" role="dialog" aria-label="Papers to show" className="papers-view">
        {groups.map(({ name, options }) => (
          <fieldset key={name}>
            <legend>{name}</legend>
            {options.map(({ key, label }) => (
              <label key={key}>
                <input type="checkbox" checked={!now.includes(key)} onChange={(e) => {
                  const shown = e.target.checked;
                  start(async () => { change({ key, shown }); await save(key, shown); });
                }} />
                {label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </>
  );
}

const shown = (m: Mark | null) => (m ? String(m.score) : "");

/** One paper: type the mark, and it saves on Enter or when you leave the box. `isUpsolved` says that it holds the upsolved mark, and `other`
 *  is then the real one, or the other way round. The bar is green up to the real mark and purple from there to the upsolved one.
 *  `isBlitz` says that the mark before upsolving is from a blitz: the bar is blue up to it. The blitz mark's own bar is full at what a blitz aims for. */
export function MarkBox({ name, label, total, mark, other, isUpsolved, isBlitz, href, solutions, save }: {
  name: string; label: string; total: number | null; mark: Mark | null; other?: Mark | null; isUpsolved?: boolean; isBlitz?: boolean; href?: string; solutions?: string;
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
  const got = saved ? percent(saved) : 0, reached = other ? percent(other) : 0;
  const real = isUpsolved ? Math.min(reached, got) : got, gain = (isUpsolved ? got : reached) - real;
  const isOwnBlitz = isBlitz && !isUpsolved, full = isOwnBlitz ? BLITZ_GOAL : 100; // a blitz's bar is full once it reaches its goal
  const goal = isOwnBlitz ? `Aim for ${outOf ? `${Math.ceil((outOf * BLITZ_GOAL) / 100)}/${outOf}` : `${BLITZ_GOAL}%`} in under half the time` : undefined;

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
    <form className={`mark${isBlitz ? " blitz" : ""}${isUpsolved ? " upsolved" : ""}${saved ? " done" : ""}${error ? " bad" : ""}`} aria-busy={pending}
      onSubmit={(e) => { e.preventDefault(); input.current?.blur(); }}>
      <div className="mark-top">
        {href ? <Link className="mark-open" href={href} aria-label={name}>{label}</Link> : <span title={goal}>{label}</span>}
        {solutions && <a className="mark-sols" href={solutions} target="_blank" aria-label={`${name} solutions`}>Sols</a>}
      </div>
      <label className="mark-field">
        <input ref={input} type="text" inputMode="decimal" autoComplete="off" maxLength={12} value={text} placeholder="–"
          aria-label={`${isUpsolved ? "Upsolved mark" : isBlitz ? "Blitz mark" : "Mark"} for ${name}`} aria-invalid={!!error} onFocus={(e) => e.target.select()}
          onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Escape") { setText(shown(saved)); setError(null); } }} />
        {outOf && !whole && <span>/{outOf}</span>}
      </label>
      {error ? <div className="mark-error" role="alert">{error}</div> : (
        <div className="mark-pct">
          <div className="mark-bar"><i style={{ width: `${Math.min(100, (real / full) * 100)}%` }} />{gain > 0 && <i className="gain" style={{ width: `${gain}%` }} />}</div>
          {saved && <span>{got}%</span>}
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
          <label>Rotate all photos <Dropdown name="rotation" label="Rotate all photos" defaultValue="0" disabled={pending} options={[
            { value: "0", label: "Keep orientation" }, { value: "270", label: "90° left" }, { value: "90", label: "90° right" }, { value: "180", label: "180°" }]} /></label>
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
