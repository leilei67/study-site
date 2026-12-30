import { readFileSync, existsSync } from "node:fs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopySmall } from "@/components/forms";
import { papers, paperHref, STUDY_DIR, fileHref } from "@/lib/library";
import { transcriptPath } from "@/lib/learner/paper-store";
import { requireUser } from "@/lib/session";
import { indexTranscript } from "@/lib/learner/transcript";
import { typstHtml } from "@/lib/typst";

export const metadata = { title: "My transcript" };
export default async function Transcript({ params }: { params: Promise<{course:string; title:string}> }) {
  await requireUser();
  const { course, title } = await params;
  const paper = papers(["PPQs"]).find(p => p.course === decodeURIComponent(course) && p.title === decodeURIComponent(title));
  if (!paper) notFound();
  const file = transcriptPath(STUDY_DIR,paper);
  if (!existsSync(file)) notFound();
  const source = readFileSync(file,"utf8");
  const script = paper.files.find(f => f.role === "My answers" && f.ok);
  const {body,links} = indexTranscript(await typstHtml(source,script && fileHref(script)));
  return <>
    <div className="crumbs"><Link href="/ai">AI dashboard</Link> › <Link href={paperHref(paper)}>{paper.course} · {paper.title}</Link></div>
    <h1>My transcript</h1>
    <p className="muted">Original working, including mistakes. Check uncertain readings against the photos.</p>
    <div className="row">
      <CopySmall text={source} label="Copy Typst" />
      {script && <a className="btn sm out" href={fileHref(script)} target="_blank" rel="noopener">Open original PDF</a>}
    </div>
    <details className="study-panel"><summary>Typst source</summary><pre className="code" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{source}</pre></details>
    {links.size > 1 && <nav className="row small" aria-label="Jump to working">{Array.from(links,([id,label])=>
      <a key={id} href={"#"+id} style={{padding:".4rem .15rem"}}>{label}</a>)}</nav>}
    <article className="prose paper-report" dangerouslySetInnerHTML={{__html:body}} />
  </>;
}
