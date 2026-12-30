import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/session";
import { groupHints, hintLabel } from "@/lib/hints";
import { findExample, findProblem } from "@/lib/content";
import { getDb, schema } from "@/lib/db";
import { Rich } from "@/lib/rich";
import { SolveButton } from "@/components/solve-button";
import { StarButton } from "@/components/star-button";
import { progressFor } from "@/lib/progress";
import { Weight } from "@/components/ui";
import { simpleView } from "@/components/view";
import { addToAnkiDeck, removeFromReview } from "./actions";
import { AskElsewhere } from "@/app/chats/ai-client";
import { QuestionChat } from "@/components/chat";

export async function generateMetadata({ params }: PageProps<"/arch/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} ${(findProblem(code)?.problem ?? findExample(code)?.example)?.title ?? ""}` };
}

export default async function ProblemPage({ params }: PageProps<"/arch/[code]">) {
  const user = await requireUser();
  const { code } = await params;
  const found = findProblem(code);
  if (!found) {
    const warmup = findExample(code);
    if (!warmup) notFound();
    const { unit, example } = warmup;
    const next = unit.archivedExamples?.includes(example) ? undefined : unit.examples[example.n];
    return (
      <>
        <Link href={`/unit/${unit.code}`}>← {unit.chapterTitle}</Link>
        <h1>{example.title}</h1>
        <p className="muted small">{example.source}</p>
        <Rich book={unit.book} html={example.statement} className="stmtbox statement" />
        {example.fig && <img className="fig" src={`/figs/${example.fig}`} alt={example.title} />}
        <h2>{example.worked ? "Worked solution" : "Walkthrough"}</h2>
        <Rich book={unit.book} html={example.intro} />
        {!example.worked && example.steps.map((step, i) => (
          <details className="study-panel" key={i}>
            <summary>Step {i + 1}</summary>
            <Rich book={unit.book} html={step} className="statement" />
          </details>
        ))}
        {example.after && <Rich book={unit.book} html={example.after} className="small muted" />}
        {example.worked ? (
          <Rich book={unit.book} html={example.solution} className="statement" />
        ) : <details className="study-panel proof">
          <summary>Worked solution</summary>
          {example.solutionFig && example.solutionFig !== example.fig &&
            <img className="fig" src={`/figs/${example.solutionFig}`} alt={`Solution for ${example.title}`} />}
          <Rich book={unit.book} html={example.solution} className="statement" />
          {example.program && <pre className="code"><code>{example.program}</code></pre>}
        </details>}
        <Link href={next ? `/arch/${next.code}` : `/unit/${unit.code}`}>{next ? `Next warm-up · ${next.title}` : "Back to problems"} →</Link>
      </>
    );
  }
  const { unit, problem: p } = found, simple = await simpleView();
  const archived = unit.archivedProblems?.includes(p);
  const db = await getDb();
  const { byUnit, hintViews } = await progressFor(user);
  const seen = new Set(hintViews.filter((h) => h.problem === code).map((h) => h.pct));
  const [inReview] = await db.select().from(schema.reviewItems)
    .where(and(eq(schema.reviewItems.userId, user.id), eq(schema.reviewItems.problem, code)));
  const [starred] = await db.select().from(schema.favourites)
    .where(and(eq(schema.favourites.userId, user.id), eq(schema.favourites.problem, code)));
  const { main, alternative, extensions } = groupHints(p.hints);
  const hintCard = (h: (typeof p.hints)[number]) => (
    <Link key={h.pct} prefetch={false} className={`hint-row${seen.has(h.pct) ? " seen" : ""}`} href={`/arch/${code}/hint/${h.pct}`}>
      <span className="hint-pct">{h.pct === 0 ? "0%" : `Hint ${h.pct}%`}</span>
      <span>{h.pct === 0 ? hintLabel(h) : h.kw}</span>
      <span className="hint-status">{seen.has(h.pct) ? "✓ Opened" : "→"}</span>
    </Link>
  );
  return (
    <>
      {simple ? <>
        <Link href={`/unit/${unit.code}`}>← {unit.chapterTitle}</Link>
        <div className="row spread">
          <h1>{p.title}</h1>
          {!archived && <SolveButton code={code} progress={byUnit.get(unit.code)!} />}
        </div>
      </> : <>
      <Link href={`/unit/${unit.code}`}>⬅️ Back to {unit.chapterTitle}</Link>
      <hr className="sep" />
      <div className="row spread">
        <h1 className="archcode">{p.code}</h1>
        <span className="row">
          <StarButton code={code} on={!!starred} />
          {archived ? <span className="badge">Previous edition · unscored</span>
            : <SolveButton code={code} progress={byUnit.get(unit.code)!} />}
        </span>
      </div>
      <div className="muted small" style={{ marginBottom: ".6rem" }}>
        Problem {p.n} · {p.title} · {p.sec}{!archived && <> · <Weight suit={unit.mode === "uni" ? "♠" : "♣"} p={p} />{p.required && <> <span className="badge req">important</span></>}</>}
      </div></>}
      <Rich book={unit.book} className="stmtbox statement" html={p.statement} />
      {!simple && <details className="archsrc"><summary>Show problem source</summary>
        <p>{p.link ? <a href={p.link} target="_blank" rel="noreferrer">{p.source} ↗</a> : p.source}</p>
      </details>}

      <h2>Hints</h2>
      <p className="small muted">Higher percentages reveal more. Stop as soon as you have a next move.</p>
      <div className="hint-list">{main.map(hintCard)}</div>
      {alternative.length > 0 && (
        <details className="hint-group">
          <summary>Try another approach</summary>
          <div className="hint-list">{alternative.map(hintCard)}</div>
        </details>
      )}
      {extensions.length > 0 && (
        <details className="hint-group">
          <summary>After solving</summary>
          <div className="hint-list">{extensions.map(hintCard)}</div>
        </details>
      )}
      {simple ? <p><Link className="btn out" prefetch={false} href={`/arch/${code}/solution`}>Show solution</Link></p> : <>
      <hr className="sep" />
      <div className="btnrow" style={{ marginTop: 0 }}>
        {!archived && <a className="btn" href="#chat">Ask Claude</a>}
        <Link className="btn out" prefetch={false} href={`/arch/${code}/solution`}>Solution</Link>
        {inReview ? (
          <form action={removeFromReview.bind(null, code)} className="row">
            <span className="badge warn">In your Anki deck</span>
            <button className="btn sm out">Remove</button>
          </form>
        ) : (
          <form action={addToAnkiDeck.bind(null, code)}>
            <button className="btn red" title="Adds this problem to your Anki review deck for this chapter">Add to Anki deck</button>
          </form>
        )}
        <a className="btn dark" href={`/anki/${unit.code}`} download>🗂️ Download Anki deck</a>
      </div></>}

      {!archived && <>
        <h2>Chat and marking</h2>
        <QuestionChat id={code} course={unit.course} />
        <details className="study-panel"><summary>Ask ChatGPT or Claude instead</summary><AskElsewhere id={unit.code} question={code} /></details>
      </>}
    </>
  );
}
