import type { Metadata } from "next";
import Link from "next/link";
import { getIndex, getUnit, unitThumb } from "@/lib/content";

export const metadata: Metadata = { title: "Problem units" };

export default async function Books() {
  const { books } = getIndex();
  return (
    <>
      <h1>Problem units</h1>
      {books.map((b) => (
        <div key={b.title} className="card">
          <h2 style={{ marginTop: 0 }}>{b.title}</h2>
          <table className="t">
            <thead><tr><th>Ch.</th><th className="pic" aria-label="Picture" /><th>Chapter</th><th>Unit</th><th className="num">Problems</th><th className="num">Target</th></tr></thead>
            <tbody>
              {b.chapters.flatMap((c) => c.units.map((u) => (
                <tr key={u.code}>
                  <td>{c.number ?? "—"}</td>
                  <td className="pic"><img src={unitThumb(getUnit(u.code)!) ?? undefined} alt="" /></td>
                  <td><Link href={`/unit/${u.code}`}>{c.title}</Link></td>
                  <td className="small">{u.code} · {u.title}</td>
                  <td className="num">{u.problems} <span className="muted small">({u.required} important)</span></td>
                  <td className="num">{u.target[0]}{u.mode === "uni" ? "♠" : "♣"} <span className="muted small">of {u.total}{u.mode === "uni" ? "♠" : "♣"}</span></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
