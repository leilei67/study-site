import Link from "next/link";
import { MY_RANK, type levelInfo } from "@/lib/levels";

type Info = ReturnType<typeof levelInfo>;

export function Stats({ stats }: { stats: Info }) {
  return (
    <>
      <h1 className="level">Level {stats.level} — <span className={`tier t${MY_RANK.tier}`}>{MY_RANK.title}</span></h1>
      <Meters stats={stats} />
    </>
  );
}

/** OTIS's four suit bars, on the dashboard and on /profile. */
export function Meters({ stats }: { stats: Info }) {
  return (
    <div className="stats4">
      {stats.meters.map((m) => (
        <Link className={`sbar c-${m.kind}`} key={m.kind} href={`/profile/points#${m.kind}`} title={`Where my ${m.name} came from`}>
          <span className="ico" aria-hidden>{m.icon}</span>
          <div className="track"><div className="fill" style={{ width: `${100 * (m.fraction + .4) / 1.4}%` }}>{m.total}{m.symbol}</div></div>
          <div className="cap"><b>{m.level} {m.name}</b><span>/ {m.next}{m.symbol}</span></div>
        </Link>
      ))}
    </div>
  );
}
