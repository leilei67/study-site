"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { matches, type Entry } from "@/lib/find-problem";

const FILTERS = {
  All: () => true,
  "To do": (e: Entry) => !e.solved,
  Important: (e: Entry) => e.required,
  Solved: (e: Entry) => e.solved,
};

export function FindProblem({ entries, initial }: { entries: Entry[]; initial: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initial);
  const [filter, setFilter] = useState<keyof typeof FILTERS>("All");
  const found = entries.filter((e) => FILTERS[filter](e) && matches(e, query));
  // A whole code opens its problem even when the filter hides it.
  const target = entries.find((e) => e.code === query.trim().toUpperCase()) ?? (found.length === 1 ? found[0] : undefined);
  return (
    <>
      <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (target) router.push(`/arch/${target.code}`); }}>
        <input type="search" autoFocus autoComplete="off" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="A7ENDS, two endpoints, Sheet 7…" aria-label="Find a problem" />
        <button className="btn" disabled={!target}>Open</button>
      </form>
      <div className="row spread find-bar">
        <span className="small muted" role="status">{found.length} problem{found.length === 1 ? "" : "s"}{target && <> · Enter opens <b className="arch">{target.code}</b></>}</span>
        <div className="toggles" role="group" aria-label="Filter problems">
          {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((key) =>
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{key}</button>)}
        </div>
      </div>
      {found.length ? (
        <table className="t problems found">
          <thead><tr><th>Code</th><th>Problem</th><th className="hide-sm">Source</th><th className="num">Points</th><th>You</th></tr></thead>
          <tbody>{found.map((e) => (
            <tr key={e.code}>
              <td><Link className="arch" href={`/arch/${e.code}`}>{e.code}</Link></td>
              <td><Link href={`/arch/${e.code}`}><b>{e.title}</b></Link>
                <div className="small muted"><Link className="quiet" href={`/unit/${e.unit}`}>{e.unitTitle}</Link></div></td>
              <td className="hide-sm small">{e.source}</td>
              <td className="num"><span className={`weight${e.required ? " req" : ""}`} title={e.required ? "Important problem" : undefined}>{e.points}</span></td>
              <td className="nowrap">{e.solved ? <span className="badge ok">✓ Solved</span>
                : e.hint !== null ? <span className="badge blue" title="The furthest hint you opened">Hint {e.hint}%</span>
                : <span className="muted small">To do</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : <p className="muted">No problem matches. <button className="text-action" onClick={() => { setQuery(""); setFilter("All"); }}>Show all</button></p>}
    </>
  );
}
