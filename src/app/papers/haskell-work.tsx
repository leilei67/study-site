"use client";

import { useEffect, useState, useTransition } from "react";
import { openWorkFolder, saveHaskell } from "./haskell-actions";

export function HaskellWork({ title, name, text, changed }: {
  title: string; name: string; text?: string; changed?: boolean;
}) {
  const [draft, setDraft] = useState<{ original: string; value: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = draft !== null && draft.value !== draft.original;
  const conflict = dirty && draft.original !== text && draft.value !== text;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save() {
    if (pending || !dirty || conflict) return;
    start(async () => {
      const problem = await saveHaskell(title, draft.original, draft.value).catch(() => "Save failed. Your draft is still here.");
      setError(problem);
      if (!problem) setDraft(null);
    });
  }

  return (
    <>
      <div className="row small" style={{ marginTop: ".75rem" }}>
        <button type="button" className="btn sm out" disabled={pending} onClick={() => {
          start(async () => setError(await openWorkFolder(title).catch(() => "Could not open the folder.")));
        }}>Open work folder</button>
        <span role="status" className="muted">{dirty ? "Unsaved changes" : changed ? "Your code is saved on this computer" : "Your copy is separate from the clean ZIP"}</span>
      </div>
      {(text !== undefined || dirty) && (
        <details className="small" style={{ marginTop: ".6rem" }}>
          <summary>Edit my code · {name}</summary>
          <textarea className="code-input" aria-label={"My code in " + name} rows={22} spellCheck={false}
            autoCapitalize="off" autoCorrect="off" wrap="off" readOnly={pending} value={draft?.value ?? text ?? ""}
            onChange={e => {
              const original = draft?.original ?? text ?? "", value = e.target.value;
              setDraft(original === value ? null : { original, value });
              setError(null);
            }}
            onKeyDown={e => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                save();
              }
            }} />
          <div className="row">
            <button className="btn sm" type="button" disabled={pending || !dirty || conflict} onClick={save}>Save code</button>
            <span className="muted">⌘ or Ctrl S to save</span>
            {dirty && <button type="button" className="linklike" disabled={pending} onClick={() => {
              if (window.confirm("Discard unsaved changes and reload your file from disk?")) {
                setDraft(null);
                setError(null);
              }
            }}>Discard edits</button>}
          </div>
        </details>
      )}
      {conflict ? <p role="alert" className="mark-error">Your file changed elsewhere. Copy your draft before discarding edits to see the saved file.</p>
        : error && <p role="alert" className="mark-error">{error}</p>}
    </>
  );
}
