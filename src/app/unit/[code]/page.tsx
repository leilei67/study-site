import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { UnitAiChats } from "@/components/ai-chats";
import { saveContext } from "@/lib/context";
import { requireUser } from "@/lib/session";
import { getUnit, unitCover, unitThumb } from "@/lib/content";
import { getDb, schema } from "@/lib/db";
import { progressFor } from "@/lib/progress";
import { GuideTable } from "@/components/guide-table";
import { SolveButton } from "@/components/solve-button";
import { ClubBar, Weight } from "@/components/ui";
import { simpleView } from "@/components/view";
import { moduleHref, moduleOf } from "@/lib/wiki";

export async function generateMetadata({ params }: PageProps<"/unit/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: getUnit(code)?.chapterTitle ?? code };
}

export default async function UnitPage({ params }: PageProps<"/unit/[code]">) {
  const user = await requireUser();
  const { code } = await params;
  const unit = getUnit(code);
  if (!unit) notFound();
  saveContext();
  const mod = moduleOf(code);
  const cover = unitCover(unit), art = unitThumb(unit);
  const suit = unit.mode === "uni" ? "♠" : "♣";
  const progress = await progressFor(user);
  const prog = progress.byUnit.get(code)!;
  const db = await getDb();
  const review = new Set((await db.select().from(schema.reviewItems)
    .where(and(eq(schema.reviewItems.userId, user.id), eq(schema.reviewItems.unit, code)))).map((r) => r.problem));
  const guided = unit.problems.some((p) => p.guide);
  const firstOfSec = new Set(unit.problems.filter((p, i) => i === 0 || unit.problems[i - 1].sec !== p.sec).map((p) => p.code));
  if (await simpleView()) return (
    <>
      <h1>{unit.chapterTitle}</h1>
      <p className="muted">{prog.solved.size} of {unit.problems.length} solved</p>
      <div className="row">
        {unit.hasPdf && <a className="btn" href={`/pdf/${unit.code}`} target="_blank">Open handout</a>}
        <Link className="btn out" href={`/unit/${unit.code}/submit`}>Record work</Link>
      </div>
      <h2>Problems</h2>
      <table className="t problems"><tbody>
        {unit.problems.map((p) => (
          <tr key={p.code}>
            <td className="muted">{p.n}</td>
            <td><Link href={`/arch/${p.code}`}>{p.title}</Link>{p.required && <span className="small muted"> · important</span>}</td>
            <td className="num"><SolveButton code={p.code} progress={prog} /></td>
          </tr>
        ))}
      </tbody></table>
      <details className="study-panel simple-ai"><summary>Ask ChatGPT or Claude</summary><UnitAiChats code={unit.code} /></details>
    </>
  );
  return (
    <>
      <div className="unit-top">
        <div className="grow">
          <div className="crumbs"><Link href={guided ? "/usaco" : "/books"}>{unit.book}</Link> {unit.chapter !== null && <> › Chapter {unit.chapter}</>}{mod && <> · <Link href={moduleHref(mod)}>Wiki: {mod.title}</Link></>}</div>
          <h1>{unit.chapterTitle} <span className="badge">{unit.code}</span></h1>
          <p>{prog.solved.size}/{unit.problems.length} solved · {prog.clubs}/{unit.target[0]}{suit} · <span title="Points for solving every problem in the handout">max {unit.total}{suit}</span></p>
          <ClubBar suit={suit} clubs={prog.clubs} target={unit.target} total={unit.total} />
          <div className="row">
            <Link className="btn sm green" href={`/unit/${unit.code}/submit`}>Record work</Link>
            <a className="btn sm out" href="#ai">Ask ChatGPT or Claude</a>
          </div>
        </div>
        {cover ? <a className="cover" href={`/pdf/${unit.code}`} target="_blank" title="Open the handout PDF">
          <img src={cover} alt={`Open the ${unit.title} handout`} />
        </a> : art && <img className="unit-art" src={art} alt="" />}
      </div>
      {unit.mode === "uni" && <p>Complete the required problems and reach {unit.target[0]}♠. Stretch target {unit.target[1]}♠.</p>}
      <h2 className="sec-title">Problems</h2>
      <p className="small muted">Marking a problem solved earns its points. Record work to add hours and photos.</p>
      {guided ? <GuideTable unit={unit} progress={prog} review={review} /> : <table className="t problems">
        <thead><tr><th>#</th><th>Problem</th><th className="hide-sm">Source</th><th className="num">{suit}</th><th>You</th></tr></thead>
        <tbody>
          {unit.problems.flatMap((p) => {
            const rows = [];
            if (firstOfSec.has(p.code)) {
              rows.push(<tr key={`s-${p.code}`}><td colSpan={5} style={{ background: "#f8f9fa" }}><b>{p.sec}</b></td></tr>);
            }
            rows.push(
              <tr key={p.code}>
                <td className="muted">{p.n}</td>
                <td><Link href={`/arch/${p.code}`}><b>{p.title}</b></Link> <Link className="arch" href={`/arch/${p.code}`} title="Hints">🗼{p.code}</Link>
                  {review.has(p.code) && <> <span className="badge warn" title="In your Anki deck">Anki</span></>}</td>
                <td className="hide-sm small">{p.source}</td>
                <td className="num"><Weight suit={suit} p={p} /></td>
                <td><SolveButton code={p.code} progress={prog} /></td>
              </tr>,
            );
            return rows;
          })}
        </tbody>
      </table>}

      <UnitAiChats code={unit.code} />
    </>
  );
}
