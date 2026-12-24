import type { Metadata } from "next";
import Link from "next/link";
import { getIndex, USACO } from "@/lib/content";

// Coding books (written by export_site.py and usaco/build.py from ~/Desktop/OTIS-Suite/coding). Problems are submitted on the judges.
const CODING = ["CSES Problem Set", USACO];
const JUDGES: Record<string, string> = {
  "CSES Problem Set": "Read the full statement and submit at cses.fi/problemset (1 s, 512 MB).",
  [USACO]: "Read the full statement and submit at usaco.org. The USACO Bronze page lists every chapter.",
};

export const metadata: Metadata = { title: "Coding" };

export default async function Coding() {
  const books = getIndex().books.filter((b) => CODING.includes(b.title));
  return (
    <>
      <h1>💻 Competitive programming</h1>
      <p className="muted">Each problem has a hint ladder and a solution with C++ code. Solve on the judge first; open hints when stuck.</p>
      {books.map((b) => (
        <div key={b.title} className="card">
          <h2 style={{ marginTop: 0 }}>{b.title}</h2>
          <p className="small muted">{JUDGES[b.title]}</p>
          <table className="t">
            <thead><tr><th>Ch.</th><th>Chapter</th><th>Unit</th><th className="num">Problems</th><th className="num">Target</th></tr></thead>
            <tbody>
              {b.chapters.flatMap((c) => c.units.map((u) => (
                <tr key={u.code}>
                  <td>{c.number ?? "—"}</td>
                  <td><Link href={`/unit/${u.code}`}>{c.title}</Link></td>
                  <td className="small">{u.code} · {u.title}</td>
                  <td className="num">{u.problems} <span className="muted small">({u.required} important)</span></td>
                  <td className="num">{u.target[0]}♣ <span className="muted small">of {u.total}♣</span></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
