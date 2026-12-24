import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getUnit } from "@/lib/content";
import { RESULT_LABEL } from "@/lib/progress";
import { fmtDate } from "@/components/ui";
import { deletePset } from "@/app/pset-actions";
import { Delete } from "@/components/forms";

export default async function PsetPage({ params }: PageProps<"/pset/[id]">) {
  const id = Number((await params).id);
  const db = await getDb();
  const [p] = Number.isInteger(id) ? await db.select().from(schema.psets).where(eq(schema.psets.id, id)) : [];
  if (!p) notFound();
  const unit = getUnit(p.unit);
  const suit = unit?.mode === "uni" ? "♠" : "♣";
  const questions = [...(unit?.problems ?? []), ...(unit?.archivedProblems ?? [])];
  // Postgres jsonb reorders keys (shortest first): list problems in the unit's order.
  const inOrder = <T,>(o: Record<string, T>) => Object.entries(o).sort(([a], [b]) =>
    questions.findIndex((x) => x.code === a) - questions.findIndex((x) => x.code === b));
  return (
    <>
      <div className="crumbs"><Link href="/past">Past unit work</Link></div>
      <h1>{unit?.chapterTitle ?? p.unit}</h1>
      <p className="muted">{fmtDate(p.createdAt)} · {p.hours}♥ · {p.clubs}{suit}</p>
      <table className="t">
        <thead><tr><th>Problem</th><th className="num">{suit}</th><th>Result</th></tr></thead>
        <tbody>
          {inOrder(p.results).map(([code, r]) => {
            const q = questions.find((x) => x.code === code);
            return (
              <tr key={code}>
                <td><Link href={`/arch/${code}`}>{q ? `${q.n}. ${q.title}` : code}</Link></td>
                <td className="num">{q && <span className={`weight${q.required ? " req" : ""}`}>[{q.points}{suit}]</span>}</td>
                <td>{RESULT_LABEL[r] ?? r}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {p.note && <div className="card" style={{ whiteSpace: "pre-wrap" }}>{p.note}</div>}
      {Object.keys(p.code ?? {}).length > 0 && <>
        <h2>Code</h2>
        {inOrder(p.code).map(([code, c]) => {
          const q = questions.find((x) => x.code === code);
          return (
            <details key={code} className="study-panel program" open>
              <summary>{q ? `${q.n}. ${q.title}` : code} <span className="code muted">{code}</span>
                {c.link && /^https:\/\//.test(c.link) && <> · <a href={c.link} target="_blank" rel="noreferrer nofollow">judge submission ↗</a></>}
                {q?.link && <> · <a href={q.link} target="_blank" rel="noreferrer">problem ↗</a></>}</summary>
              {c.src ? <pre className="code"><code>{c.src}</code></pre> : <p className="small muted">No code pasted.</p>}
            </details>
          );
        })}
      </>}
      {p.images.length > 0 && <h2>Photos</h2>}
      <div className="thumbs big">{p.images.map((src) => <a key={src} href={`/api/files/${src}`} target="_blank"><img src={`/api/files/${src}`} alt="solution page" /></a>)}</div>
      <Delete action={deletePset.bind(null, p.id)} what="this record and its photos" />
    </>
  );
}
