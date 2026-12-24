import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/session";
import { findProblem } from "@/lib/content";
import { groupHints, hintLabel } from "@/lib/hints";
import { getDb, schema } from "@/lib/db";
import { Rich } from "@/lib/rich";
import { HintKeys } from "./keys";

export async function generateMetadata({ params }: PageProps<"/arch/[code]/hint/[pct]">): Promise<Metadata> {
  const { code, pct } = await params;
  return { title: `${code} hint ${pct}%` };
}

export default async function HintPage({ params }: PageProps<"/arch/[code]/hint/[pct]">) {
  const user = await requireUser();
  const { code, pct: pctS } = await params;
  const found = findProblem(code);
  if (!found) notFound();
  const { unit, problem: p } = found;
  const { main, alternative, extensions } = groupHints(p.hints);
  const group = [main, alternative, extensions].find((list) => list.some((h) => String(h.pct) === pctS));
  if (!group) notFound();
  const pct = Number(pctS);
  const i = group.findIndex((h) => h.pct === pct);
  const h = group[i], prev = group[i - 1], next = group[i + 1];
  const db = await getDb();
  await db.insert(schema.hintViews).values({ userId: user.id, problem: code, pct }).onConflictDoNothing();
  const seen = new Set((await db.select().from(schema.hintViews)
    .where(and(eq(schema.hintViews.userId, user.id), eq(schema.hintViews.problem, code)))).map((v) => v.pct));
  const opened = (x: typeof h | undefined) => (x && seen.has(x.pct) ? `/arch/${code}/hint/${x.pct}` : undefined);
  const diagram = main.find((item) => item.pct === 0 && item.kw === "diagram");
  const heading = group === main ? "Hints" : group === alternative ? "Another approach" : "After solving";
  return (
    <>
      <HintKeys back={`/arch/${code}`} prev={opened(prev)} next={opened(next)} />
      <div className="crumbs"><Link href={`/arch/${code}`}>← {code}</Link> · {heading}</div>
      <h1>{p.title}</h1>
      <nav className="hint-steps" aria-label={heading}>
        {group.map((item) => (
          <Link key={item.pct} prefetch={false} href={`/arch/${code}/hint/${item.pct}`}
            aria-current={item === h ? "page" : undefined} title={item.kw}>
            {item === diagram ? "Diagram" : `${item.pct}%`}
          </Link>
        ))}
      </nav>
      <section className="archhint">
        <h2 className="hp">Hint {pct}%{h.kw && <span> {h.kw}</span>}</h2>
        <Rich book={unit.book} className="body statement" html={h.html} />
      </section>
      <nav className="hint-nav" aria-label="Hint navigation">
        <Link prefetch={false} href={prev ? `/arch/${code}/hint/${prev.pct}` : `/arch/${code}`}>
          ← {prev ? hintLabel(prev) : "Problem"}
        </Link>
        {next ? (
          <Link prefetch={false} href={`/arch/${code}/hint/${next.pct}`}>{hintLabel(next)} →</Link>
        ) : (
          <Link prefetch={false} href={`/arch/${code}/solution`}>View solution options →</Link>
        )}
      </nav>
      <details className="study-panel"><summary>Problem statement</summary>
        <Rich book={unit.book} className="statement" html={p.statement} />
      </details>
      {diagram && h !== diagram && <details className="study-panel"><summary>Diagram</summary>
        <Rich book={unit.book} className="statement" html={diagram.html} />
      </details>}
      <p className="small"><Link href={`/arch/${code}#chat`}>Ask Claude about your approach</Link> <span className="muted">· Esc goes back to the problem, ← and → move between opened hints</span></p>
    </>
  );
}
