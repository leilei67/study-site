import Link from "next/link";
import { unitThumb, type Unit } from "@/lib/content";
import { STATE_ICON, stateOf, type ByUnit } from "./wiki-list";

/** A module's submodules, each with its picture and my progress. */
export function SubmoduleTable({ units, byUnit }: { units: Unit[]; byUnit: ByUnit }) {
  // Units of one chapter (DPA, DPB) share a chapter title: name those by their own title.
  const shared = new Set(units.filter((u, i) => units.findIndex((v) => v.chapterTitle === u.chapterTitle) !== i).map((u) => u.chapterTitle));
  return (
    <div className="book">
      {units.map((unit) => {
        const s = stateOf(byUnit, unit.code);
        const thumb = unitThumb(unit);
        const suit = unit.mode === "uni" ? "♠" : "♣";
        const [name, other] = shared.has(unit.chapterTitle) ? [unit.title, unit.chapterTitle]
          : [`${unit.chapter ? `${unit.chapter}. ` : ""}${unit.chapterTitle}`, unit.title === unit.chapterTitle ? "" : unit.title];
        return (
          <div key={unit.code} className={`wiki-module ${s}`}>
            <span className="cd">{STATE_ICON[s]}<br />{unit.code}</span>
            {thumb ? <img src={thumb} alt="" /> : <span className="thumb-gap" />}
            <div className="nm">
              <Link href={`/unit/${unit.code}`}>{name}</Link>
              <div className="sub">{other && `${other} · `}{unit.problems.length} problems · {byUnit.get(unit.code)?.clubs ?? 0}/{unit.target[0]}{suit} · max {unit.total}{suit}</div>
            </div>
            <Link className="btn sm out" href={`/unit/${unit.code}`} aria-label={`Open ${name}`}>Open</Link>
          </div>
        );
      })}
    </div>
  );
}
