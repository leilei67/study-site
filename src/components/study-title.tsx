"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ghost, placeFor, suggest, type Title } from "@/lib/study-suggest";

/**
 * Types the title of a block, with a prediction shown ahead of the cursor as in a code editor. Tab takes the prediction,
 * the arrows pick another, Enter keeps what I typed and Esc leaves the title alone. `done` gets the new place, or null for no change.
 */
export function TitleEditor({ title, titles, near, done }: { title: string; titles: Title[]; near: string[]; done: (place: string | null) => void }) {
  const [typed, setTyped] = useState(title), [at, setAt] = useState(-1), id = useId();
  const list = useRef<HTMLUListElement>(null), closed = useRef(false);
  const changed = typed !== title, found = changed ? suggest(typed, titles, near) : suggest("", titles.filter((t) => t.name !== title), near);
  const next = changed && typed.trim() ? found[Math.max(at, 0)] : found[at]; // what Tab takes

  useEffect(() => { list.current?.scrollIntoView({ block: "nearest" }); }, []);

  const finish = (place: string | null) => { if (!closed.current) { closed.current = true; done(place); } }; // once: closing also takes the focus away
  const keep = () => finish(changed ? placeFor(typed, titles) : null);

  function key(e: React.KeyboardEvent) {
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (by && found.length) setAt((at + by + found.length + (at < 0 && by < 0 ? 1 : 0)) % found.length);
    else if (e.key === "Tab" && !e.shiftKey && next) finish(next.place);
    else if (e.key === "Enter") { if (at >= 0 && found[at]) finish(found[at].place); else keep(); }
    else if (e.key === "Escape") finish(null);
    else return;
    e.preventDefault();
  }

  return (
    <span className="cal-edit">
      <span className="cal-ghost" aria-hidden><span>{typed}</span>{next && typed.trim() && changed && ghost(typed, next)}</span>
      <input type="text" value={typed} maxLength={120} autoFocus autoComplete="off" spellCheck={false} placeholder="What was this?" onFocus={(e) => e.target.select()}
        role="combobox" aria-label="Title" aria-expanded={found.length > 0} aria-controls={id} aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        onChange={(e) => { setTyped(e.target.value); setAt(-1); }} onKeyDown={key} onBlur={keep} />
      <ul className="cal-titles" id={id} role="listbox" aria-label="Predictions" ref={list} onPointerDown={(e) => e.preventDefault() /* keeps the focus, so that the click counts */}>
        {found.map((t, i) => (
          <li key={t.place} id={`${id}-${i}`} role="option" aria-selected={t === next} onClick={() => finish(t.place)}><span>{t.name}</span><small>{t.kind}</small></li>
        ))}
        <li className="cal-keys" role="presentation">Tab takes the prediction · Enter keeps your own words</li>
      </ul>
    </span>
  );
}
