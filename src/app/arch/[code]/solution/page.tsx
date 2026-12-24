import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findProblem, problemFig } from "@/lib/content";
import { groupHints } from "@/lib/hints";
import { Rich } from "@/lib/rich";
import { Reveal } from "./reveal";
import { recordSolutionView } from "../actions";

export async function generateMetadata({ params }: PageProps<"/arch/[code]/solution">): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} solution` };
}

function ProofText({ book, html }: { book: string; html: string }) {
  return (
    <div className="proof-text">
      {html.split("<br>").map((part, index) => (
        <Rich key={index} book={book} className={part.trim().startsWith("<b>Think back.</b>") ? "reflection" : "statement"} html={part} />
      ))}
    </div>
  );
}

export default async function SolutionPage({ params }: PageProps<"/arch/[code]/solution">) {
  const { code } = await params;
  const found = findProblem(code);
  if (!found) notFound();
  const { unit, problem: p } = found;
  const { proofs, extensions } = groupHints(p.hints);
  const record = recordSolutionView.bind(null, code);
  const figure = problemFig(p) ?? p.solutionFig;
  return (
    <>
      <div className="crumbs"><Link href={`/arch/${code}`}>← {code} · Back to hints</Link></div>
      <h1>{p.title}</h1>
      <details className="study-panel"><summary>Problem statement</summary>
        <Rich book={unit.book} className="statement" html={p.statement} />
      </details>
      <h2>Solution</h2>
      <p className="small muted">Try the key idea first. You can open the proof whenever you’re ready.</p>
      {p.key && <details className="study-panel idea"><summary>Key idea</summary>
        <Rich book={unit.book} className="statement" html={p.key} />
      </details>}
      {p.insights.length > 0 && (
        <details className="study-panel"><summary>Outline</summary>
          <ol type="a" className="outline">{p.insights.map((step, i) =>
            <li key={i}><Rich book={unit.book} as="span" html={step} /></li>)}</ol>
        </details>
      )}
      <Reveal title="Full proof" onReveal={record}>
        {p.solutionFig && <img className="fig" src={`/figs/${p.solutionFig}`} alt={`Solution diagram for ${p.title}`} />}
        <ProofText book={unit.book} html={p.solution} />
        {p.program && <details className="study-panel program"><summary>Code ({p.lang === "cpp" || !p.lang ? "C++" : p.lang})</summary>
          <pre className="code"><code>{p.program}</code></pre>
        </details>}
        <p className="small muted">{p.solutionSource}{p.link && <> · <a href={p.link} target="_blank" rel="noreferrer">Problem source ↗</a></>}</p>
      </Reveal>
      {proofs.map((proof) => (
        <Reveal key={proof.title} title="Second solution" onReveal={record}>
          <h3>{proof.title}</h3>
          {figure && <img className="fig" src={`/figs/${figure}`} alt={`Diagram for ${p.title}`} />}
          <ProofText book={unit.book} html={proof.html} />
        </Reveal>
      ))}
      {extensions.length > 0 && <details className="study-panel"><summary>After solving</summary>
        {extensions.map((h) => <Rich key={h.pct} book={unit.book} className="statement" html={h.html} />)}
      </details>}
      <p className="small muted">To review this later, choose <b>Add to Anki deck</b> on the <Link href={`/arch/${code}`}>problem page</Link>.</p>
    </>
  );
}
