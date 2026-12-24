"use client";
import { startTransition, useActionState, useState } from "react";
import { compressImage } from "@/lib/compress";

type P = { code: string; n: number | string; title: string; points: number; required: boolean; credited: boolean; initial: string; judge: string | null };

export function SubmitForm({ suit, coding, problems, results, action }: {
  suit: string; coding: boolean; problems: P[]; results: [string, string][];
  action: (prev: string | null, form: FormData) => Promise<string | null>;
}) {
  const [error, run, pending] = useActionState(action, null);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(problems.map((p) => [p.code, p.initial])));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const raw = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    form.delete("photos");
    try {
      for (const f of raw) form.append("images", await compressImage(f));
    } catch (err) {
      alert((err as Error).message);
      setBusy(false);
      return;
    }
    setBusy(false);
    startTransition(() => run(form));
  }

  return (
    <form onSubmit={onSubmit} className="stack" style={{ maxWidth: 760 }}>
      <table className="t">
        <thead><tr><th>Problem</th><th className="num">{suit}</th><th>Result</th></tr></thead>
        <tbody>
          {problems.flatMap((p) => [
            <tr key={p.code}>
              <td>{p.n}. {p.title} <span className="code muted">{p.code}</span></td>
              <td className="num"><span className={`weight${p.required ? " req" : ""}`}>[{p.points}{suit}]</span></td>
              <td>
                {p.credited ? <span className="badge ok">already solved</span> : (
                  <select name={`r_${p.code}`} aria-label={p.title} defaultValue={p.initial}
                    onChange={(e) => setPicked((x) => ({ ...x, [p.code]: e.target.value }))}>
                    <option value="">Not attempted</option>
                    {results.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                )}
              </td>
            </tr>,
            // coding units: paste the program and/or the judge's "Accepted" link for each problem worked on
            coding && !p.credited && picked[p.code] ? (
              <tr key={`${p.code}-code`} className="code-row">
                <td colSpan={3}>
                  <details open={picked[p.code] !== "stuck"}>
                    <summary className="small">Code for {p.code}{p.judge && <> · <a href={p.judge} target="_blank" rel="noreferrer">submit on the judge ↗</a></>}</summary>
                    <textarea name={`c_${p.code}`} className="code-input" spellCheck={false} maxLength={20000}
                      placeholder="Paste your C++ program here" aria-label={`Code for ${p.title}`} />
                    <input type="url" name={`l_${p.code}`} placeholder="Link to your accepted submission (optional)" aria-label={`Judge link for ${p.title}`} />
                  </details>
                </td>
              </tr>
            ) : null,
          ])}
        </tbody>
      </table>
      <p className="small muted" style={{ margin: 0 }}>Problems marked &quot;Stuck&quot; go into your Anki deck for this chapter.</p>
      <label>Photos of your written work (optional, up to 12)
        <input type="file" name="photos" accept="image/*" multiple onChange={(e) => setCount(e.target.files?.length ?? 0)} />
      </label>
      {count > 12 && <div className="flash err">Too many photos: pick at most 12.</div>}
      <label>Hours spent on this unit since you last recorded work
        <input type="number" name="hours" min="0" max="100" step="0.5" defaultValue="1" style={{ maxWidth: 140 }} />
      </label>
      <label>Notes (optional)<textarea name="note" placeholder="Key ideas, mistakes to avoid…" /></label>
      {error && <div className="flash err">{error}</div>}
      <button className="btn" disabled={busy || pending || count > 12}>{busy ? "Preparing photos…" : pending ? "Saving…" : "Save work"}</button>
    </form>
  );
}
