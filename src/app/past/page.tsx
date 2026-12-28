import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import { progressFor } from "@/lib/progress";
import { getUnit } from "@/lib/content";
import { fmtDate } from "@/components/ui";

export const metadata: Metadata = { title: "Past unit work" };

export default async function Past() {
  const user = await requireUser();
  const { psets } = await progressFor(user);
  return (
    <>
      <h1>Past unit work</h1>
      {psets.length === 0 ? <p>Nothing recorded yet. Open a <Link href="/books">problem unit</Link> and choose “Record work” to save your results and photos. Problems you only marked solved are under “Solved” on <Link href="/arch">Find a problem</Link>.</p> : (
        <table className="t">
          <thead><tr><th>Unit</th><th>Date</th><th className="num">Points</th><th className="num">♥</th></tr></thead>
          <tbody>
            {psets.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/pset/${p.id}`}>{getUnit(p.unit)?.chapterTitle ?? p.unit}</Link> <span className="code muted">{p.unit}</span></td>
                <td>{fmtDate(p.createdAt)}</td>
                <td className="num">{p.clubs}{getUnit(p.unit)?.mode === "uni" ? "♠" : "♣"}</td>
                <td className="num">{p.hours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="small">Study time is on the <Link href="/calendar">study calendar</Link>.</p>
    </>
  );
}
