"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { dropUnit, moveUnits } from "@/app/unit-actions";
import { Dropdown } from "@/components/dropdown";
import type { Movable } from "@/lib/unit-list";
import type { UnitProgress } from "@/lib/work";

const ROW = {
  stretch: ["done", "✅", "Stretch target reached"],
  done: ["done", "✅", "Target reached"],
  started: ["cur", "🌠", "In progress"],
  new: ["new", "📖", "Not started"],
};

type Module = {
  code: string; book: string; suit: string; chapter: number | null; title: string; thumb: string | null; pdf: boolean;
  clubs: number; target: number; max: number; coding: boolean; status: UnitProgress["status"];
  problems: { code: string; title: string; n: number | string; solved: boolean }[];
};

const completed = (u: Module) => u.status === "done" || u.status === "stretch", started = (u: Module) => u.status !== "new";
const filters = {
  All: () => true,
  Completed: completed,
  Incomplete: (u: Module) => !completed(u),
  "Not started": (u: Module) => !started(u),
  Started: started,
};

/** Up and down buttons for a unit or a book. */
function Arrows({ what, name, at, of }: { what: Movable; name: string; at: number; of: number }) {
  return ([[-1, "↑", "up"], [1, "↓", "down"]] as const).map(([by, arrow, way]) => (
    <form key={way} action={moveUnits.bind(null, what, by)}>
      <button className="btn sm out" disabled={by < 0 ? at === 0 : at === of - 1} aria-label={`Move ${name} ${way}`} title={`Move ${way}`}>{arrow}</button>
    </form>
  ));
}

/** The dashboard's list of problem units. `mode` is the Uni / Non-uni switch, which chooses the units passed in. "Manage" reorders, drops and restores them. */
export function UnitRows({ books, dropped, mode }: { books: { title: string; units: Module[] }[]; dropped: Module[]; mode: ReactNode }) {
  const [managing, setManaging] = useState(false);
  const [filter, setFilter] = useState<keyof typeof filters>("All");
  const [expanded, setExpanded] = useState<string[]>([]);
  const visible = books.map((b) => ({ ...b, units: b.units.filter(filters[managing ? "All" : filter]) })).filter((b) => b.units.length);
  return (
    <section id="modules">
      <div className="row spread units-head">
        <h2>Problem units</h2>
        <button className={`btn sm ${managing ? "" : "out"}`} aria-pressed={managing} onClick={() => setManaging(!managing)}>{managing ? "Done" : "Manage"}</button>
      </div>
      <div className="row spread">
        {mode}
        {managing ? <Link href="/new-handout">+ New handout</Link> : <div className="units-filter">
          <Dropdown label="Filter units" value={filter} onChange={(key) => setFilter(key as keyof typeof filters)}
            options={(Object.keys(filters) as (keyof typeof filters)[]).map((key) => ({ value: key, label: `${key} (${books.reduce((n, b) => n + b.units.filter(filters[key]).length, 0)})` }))} />
        </div>}
      </div>
      {!books.length && dropped.length > 0 && <p className="muted">You dropped every unit here.{!managing && <> <button className="text-action" onClick={() => setManaging(true)}>Add some back</button></>}</p>}
      {!visible.length && !(!books.length && dropped.length) && <p className="muted">No units in this view. <button className="text-action" onClick={() => setFilter("All")}>Show all</button></p>}
      {visible.map(({ title, units }, b) => (
        <div key={title} className="book">
          <header className="row spread">
            <h3>{title}</h3>
            {managing && visible.length > 1 && <div className="manage"><Arrows what={{ book: title }} name={title} at={b} of={visible.length} /></div>}
          </header>
          {units.map((u, i) => {
            const [cls, icon, description] = ROW[u.status];
            const row = `${title}-${u.code}`;
            const listId = `list-${row.replace(/\W+/g, "-")}`;
            const open = expanded.includes(row);
            return (
              <div className={`module ${cls}${u.coding ? " coding" : ""}`} key={u.code}>
                <div className="module-top">
                  <button className="expand" aria-expanded={open} aria-controls={listId}
                    aria-label={`${open ? "Hide" : "Show"} problems for ${u.title}`}
                    onClick={() => setExpanded(open ? expanded.filter((c) => c !== row) : [...expanded, row])}>{open ? "▾" : "▸"}</button>
                  <span className="cd" title={description}>{icon}<br />{u.code}</span>
                  {u.thumb && <img src={u.thumb} alt="" />}
                  <div className="nm">
                    <Link href={`/unit/${u.code}`}>{u.chapter ? `${u.chapter}. ` : ""}{u.title}</Link>
                    <div className="sub">{u.problems.filter((p) => p.solved).length}/{u.problems.length} solved · {u.clubs}/{u.target}{u.suit} · max {u.max}{u.suit}</div>
                    <div className="row-bar" aria-hidden><i style={{ width: `${Math.min(100, (100 * u.clubs) / Math.max(u.target, 1))}%` }} /></div>
                  </div>
                  {managing ? <div className="manage">
                    {units.length > 1 && <Arrows what={{ unit: u.code }} name={u.title} at={i} of={units.length} />}
                    <form action={dropUnit.bind(null, u.code, true)}><button className="btn sm gray" aria-label={`Drop ${u.title}`}>Drop</button></form>
                  </div> : <div className="ic">
                    {u.pdf && <a href={`/pdf/${u.code}`} target="_blank" title="Handout PDF">📋</a>}
                    <Link href={`/unit/${u.code}/submit`} title="Record work">📤</Link>
                    <a href={`/anki/${u.code}`} title="Anki review deck">🃏</a>
                  </div>}
                </div>
                <div id={listId} hidden={!open} className="module-list">
                  {u.problems.map((p) => <Link key={p.code} href={`/arch/${p.code}`}>{p.solved ? "✓" : "○"} {p.n}. {p.title}</Link>)}
                </div>
              </div>
            );
          })}
        </div>
      ))}
      {managing && dropped.length > 0 && <div className="book">
        <h3>Dropped</h3>
        <p className="small muted">Their work and points still count.</p>
        {dropped.map((u) => (
          <div key={u.code} className="module dropped">
            <div className="module-top">
              <span className="cd">{u.code}</span>
              {u.thumb && <img src={u.thumb} alt="" />}
              <div className="nm"><Link href={`/unit/${u.code}`}>{u.title}</Link><div className="sub">{u.book} · {u.clubs}/{u.target}{u.suit}</div></div>
              <div className="manage"><form action={dropUnit.bind(null, u.code, false)}><button className="btn sm green" aria-label={`Add ${u.title} back`}>Add back</button></form></div>
            </div>
          </div>
        ))}
      </div>}
    </section>
  );
}
