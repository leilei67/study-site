import Link from "next/link";
import { getUnit } from "@/lib/content";
import { renderMath } from "@/lib/rich";
import type { UnitProgress } from "@/lib/work";
import { moduleHref, type WikiModule } from "@/lib/wiki";

/** Every unit is open here (one reader, nothing to unlock), so a submodule shows how far I am. */
export type UnitState = "done" | "started" | "new";
export const STATE_ICON: Record<UnitState, string> = { done: "✓", started: "⏲", new: "○" };
const STATE_LABEL: Record<UnitState, string> = { done: "target reached", started: "in progress", new: "not started" };

export type ByUnit = Map<string, UnitProgress>;
export function stateOf(byUnit: ByUnit, unit: string): UnitState {
  const status = byUnit.get(unit)?.status ?? "new";
  return status === "stretch" ? "done" : status;
}

/** Modules as on the OTIS catalogue: name, description, and each submodule's code with its state. */
export function WikiList({ pages, byUnit }: { pages: WikiModule[]; byUnit: ByUnit }) {
  return (
    <ul className="wiki-list">
      {pages.map((m) => (
        <li key={m.slug}>
          <Link className="wiki-thumb" href={moduleHref(m)} tabIndex={-1} aria-hidden>{m.icon}</Link>
          <div>
            <Link className="wiki-name" href={moduleHref(m)}>{m.title}</Link>
            {m.units.map((code) => {
              const s = stateOf(byUnit, code);
              return <span key={code} className={`subcode ${s}`} title={`${getUnit(code)?.chapterTitle ?? code}: ${STATE_LABEL[s]}`}>
                {code}<sup>{STATE_ICON[s]}</sup></span>;
            })}
            {m.stub && <span className="badge">coming soon</span>}
            {m.description && <p className="small" dangerouslySetInnerHTML={{ __html: renderMath(m.description) }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StateLegend() {
  return <p className="small muted">Submodules: {(["done", "started", "new"] as const).map((s, i) =>
    <span key={s}>{i > 0 && " · "}<span className={`subcode ${s}`}>{STATE_ICON[s]}</span>{STATE_LABEL[s]}</span>)}.</p>;
}
