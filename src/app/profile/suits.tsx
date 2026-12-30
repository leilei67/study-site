import Link from "next/link";
import type { ReactNode } from "react";
import { GapText } from "@/components/gap";
import { rankAt, trackTenths, type levelInfo } from "@/lib/levels";
import type { MarkedPaper } from "@/lib/library";
import { paperSpades } from "@/lib/paper-marks";
import type { Standing } from "@/lib/profile-stats";
import type { UnitProgress } from "@/lib/work";
import { cfDate, tier } from "./charts";

const round = (n: number) => Math.round(n * 100) / 100;
type Row = { u: UnitProgress; got: ReactNode; note?: ReactNode };

/** A Codeforces side box: "→ Title", then its contents. */
export function Box({ title, aside, id, className = "", children }: { title: ReactNode; aside?: ReactNode; id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`cf-box ${className}`} id={id}>
      <div className="caption"><h2><span aria-hidden>→ </span>{title}</h2>{aside && <span className="notice">{aside}</span>}</div>
      {children}
    </section>
  );
}

/** Where each suit's points came from and what its next level needs (OTIS-WEB's stats page). */
export function Suits({ stats, units, papers, upsolved, blitzed, otherHours }: { stats: ReturnType<typeof levelInfo>; units: UnitProgress[]; papers: MarkedPaper[]; upsolved: MarkedPaper[]; blitzed: MarkedPaper[]; otherHours: number }) {
  const solved = (u: UnitProgress) => `${u.solved.size} of ${u.unit.problems.length} solved`;
  const earning = (list: MarkedPaper[]) => list.filter((p) => paperSpades([p])).length, fromPapers = paperSpades([...papers, ...upsolved, ...blitzed]);
  const log: Record<string, { rule: string; rows: Row[] }> = {
    club: {
      rule: "Solve problems in non-uni units. D units count 1.3× and Z units 1.5×.",
      rows: units.filter((u) => u.unit.mode !== "uni" && u.clubs).map((u) => {
        const bonus = trackTenths(u.unit) / 10;
        return { u, got: `${u.clubs}♣${bonus === 1 ? "" : ` × ${bonus}`}`, note: solved(u) };
      }),
    },
    heart: { rule: "Study. The site guesses when you did, and you check it the next day. You can also add hours when you record work.", rows: units.filter((u) => u.hours).map((u) => ({ u, got: `${round(u.hours)}♥` })) },
    spade: { rule: "Solve problems in university units, and get a past paper marked: 10♠ for a January test, 20♠ for a Haskell test or any other paper. A paper counts once, marked or upsolved. A blitz of a Haskell paper earns 10♠, and the other 10♠ come when you mark or upsolve that paper.", rows: units.filter((u) => u.unit.mode === "uni" && u.clubs).map((u) => ({ u, got: `${u.clubs}♠`, note: solved(u) })) },
    diam: {
      rule: "Reach a unit’s target. Each unit counts once.",
      rows: [
        ...units.filter((u) => u.status === "done" || u.status === "stretch").map((u) => ({ u, got: "1♦", note: u.status === "stretch" ? "Stretch target reached" : "Target reached" })),
        ...units.filter((u) => u.status === "started").map((u) => ({ u, got: "–", note: <GapText progress={u} /> })),
      ],
    },
  };
  const others: Record<string, { href: string; name: string; note: string; got: string } | false> = {
    heart: otherHours > 0 && { href: "/calendar", name: "Other study", note: "Past papers, sheets without a unit and your own titles", got: `${round(otherHours)}♥` },
    spade: fromPapers > 0 && { href: "/papers", name: "Past papers", note: `${earning(papers)} marked, ${earning(upsolved)} upsolved${earning(blitzed) ? `, ${earning(blitzed)} blitzed` : ""}`, got: `${fromPapers}♠` },
  };
  return stats.meters.map((m) => { const other = others[m.kind]; return (
    <Box key={m.kind} id={m.kind} className={`suit c-${m.kind}`} title={`${m.name}: ${m.level}`} aside={`${round(m.next - m.total)}${m.symbol} to ${m.level + 1}`}>
      <p className="notice"><b>{m.total}{m.symbol}</b> {log[m.kind].rule}</p>
      {(log[m.kind].rows.length > 0 || other) && <table className="cf-table"><tbody>{other && (
        <tr>
          <td className="left"><Link href={other.href}>{other.name}</Link><div className="notice">{other.note}</div></td>
          <td className="nowrap"><b>{other.got}</b></td>
        </tr>
      )}{log[m.kind].rows.map(({ u, got, note }) => (
        <tr key={u.unit.code}>
          <td className="left"><Link href={`/unit/${u.unit.code}`}>{u.unit.chapterTitle}</Link><div className="notice">{u.unit.code}{note && <> · {note}</>}</div></td>
          <td className="nowrap"><b>{got}</b></td>
        </tr>
      ))}</tbody></table>}
    </Box>
  ); });
}

/** The next rank and the ones I have, with the day I reached each. */
export function Ranks({ level, history }: { level: number; history: Standing[] }) {
  const row = (l: number) => {
    const reached = history.find((h) => h.level >= l);
    return <tr key={l} aria-current={l === level || undefined}><td>{l}</td><td><b className={`tier t${tier(l)}`}>{rankAt(l)}</b></td><td>{l > level ? "next" : reached ? cfDate(reached.at) : "–"}</td></tr>;
  };
  const all = Array.from({ length: level + 1 }, (_, i) => level + 1 - i), head = <thead><tr><th>Level</th><th>Rank</th><th>Reached</th></tr></thead>;
  return (
    <Box title="Ranks">
      <table className="cf-table">{head}<tbody>{all.slice(0, 6).map(row)}</tbody></table>
      {all.length > 6 && <details className="view-all"><summary>View all →</summary><table className="cf-table"><tbody>{all.slice(6).map(row)}</tbody></table></details>}
    </Box>
  );
}
