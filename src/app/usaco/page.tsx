import type { Metadata } from "next";
import Link from "next/link";
import { getUnit, unitThumb, USACO, usacoChapters } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { ClubBar } from "@/components/ui";

export const metadata: Metadata = { title: USACO };

export default async function UsacoPage() {
  const { byUnit } = await progressFor(await requireUser());
  const chapters = usacoChapters();
  return (
    <>
      <h1>🐄 {USACO}</h1>
      <p>The chapters of the <a href="https://usaco.guide/bronze" target="_blank" rel="noreferrer">USACO Guide</a>. A finished chapter has a handout, hints and solutions.
        Solve the starred problems (<span className="star">★</span>) first: they are required. Submit at <a href="https://usaco.org" target="_blank" rel="noreferrer">usaco.org</a>.</p>
      <table className="t chapters">
        <thead><tr><th>Ch.</th><th colSpan={2}>Chapter</th><th className="num">Problems</th><th className="num">Handout</th></tr></thead>
        <tbody>
          {chapters.flatMap((c, i) => {
            const unit = c.unit && getUnit(c.unit.code), done = unit && byUnit.get(unit.code), art = unit && unitThumb(unit);
            const count = <td className="num">{c.problems || "None"}{c.starred > 0 && <> <span className="muted small">({c.starred}<span className="star">★</span>)</span></>}</td>;
            const rows = chapters[i - 1]?.group === c.group ? [] : [<tr key={c.group} className="group"><td colSpan={5}><b>{c.group}</b></td></tr>];
            rows.push(unit && done ? (
              <tr key={c.id}>
                <td>{c.number}</td>
                <td className="pic">{art && <img src={art} alt="" />}</td>
                <td><Link href={`/unit/${unit.code}`}><b>{c.title}</b></Link>
                  <div className="small muted">{done.solved.size}/{unit.problems.length} solved · {done.clubs}/{unit.target[0]}♣</div>
                  <ClubBar clubs={done.clubs} target={unit.target} total={unit.total} /></td>
                {count}
                <td className="num"><a className="btn sm" href={`/pdf/${unit.code}`} target="_blank">Open PDF</a></td>
              </tr>
            ) : (
              <tr key={c.id} className="unmade">
                <td>{c.number}</td><td colSpan={2}>{c.title}</td>{count}
                <td className="num small">{c.problems > 0 && <span className="hide-sm">Not made yet · </span>}<a href={`https://usaco.guide/bronze/${c.id}`} target="_blank" rel="noreferrer">Guide ↗</a></td>
              </tr>
            ));
            return rows;
          })}
        </tbody>
      </table>
      <p className="small muted">Problem lists, stars and difficulty ratings are the USACO Guide&apos;s, under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>.</p>
    </>
  );
}
