import Link from "next/link";
import { SolveButton } from "@/components/solve-button";
import { Weight } from "@/components/ui";
import type { Unit } from "@/lib/content";
import type { UnitProgress } from "@/lib/work";

/** The problems of a USACO chapter, in the columns of usaco.guide's own tables. A star means required. */
export function GuideTable({ unit, progress, review }: { unit: Unit; progress: UnitProgress; review: Set<string> }) {
  const starred = unit.problems.filter((p) => p.required);
  return (
    <>
      <p><span className="star">★</span> The {starred.length} starred problems are required: {starred.reduce((sum, p) => sum + p.points, 0)}♣. Stretch target {unit.target[1]}♣.</p>
      <table className="t problems guide">
        <thead><tr><th>Status</th><th className="hide-sm">Source</th><th>Problem</th><th>Difficulty</th><th className="hide-sm">Tags</th><th className="num">♣</th></tr></thead>
        <tbody>
          {unit.problems.map((p) => (
            <tr key={p.code}>
              <td><SolveButton code={p.code} progress={progress} /></td>
              <td className="hide-sm"><a className="src" href={p.link!} target="_blank" rel="noreferrer" title={`${p.source} on usaco.org`}>{p.guide!.source}</a></td>
              <td>{p.required && <span className="star" title="Required" aria-label="Required">★ </span>}
                <Link href={`/arch/${p.code}`}><b>{p.title}</b></Link> <Link className="arch" href={`/arch/${p.code}`} title="Hints">🗼{p.code}</Link>
                {review.has(p.code) && <> <span className="badge warn" title="In your Anki deck">Anki</span></>}</td>
              <td><span className={`lvl ${p.guide!.difficulty.toLowerCase().replace(" ", "-")}`}>{p.guide!.difficulty}</span></td>
              <td className="hide-sm small"><details><summary>Show tags</summary>{p.guide!.tags.join(", ") || "None"}</details></td>
              <td className="num"><Weight p={p} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
