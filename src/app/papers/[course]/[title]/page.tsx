import type { Metadata } from "next";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fileHref, markedInLatex, markingPath, markingText, paperId, papers, paperTotals, scriptPath, STUDY_DIR } from "@/lib/library";
import { feedbackHtml, fullName, markingPrompt, readMarking } from "@/lib/paper-marking";
import { readReflection } from "@/lib/paper-reflection";
import { NO_FILE } from "@/lib/platform";
import { renderMath } from "@/lib/rich";
import { requireUser } from "@/lib/session";
import { typstHtml } from "@/lib/typst";
import { saveMark, saveReflection, uploadScript } from "../../actions";
import { AddScript, MarkBox, PaperReflection, RefreshOnReturn } from "../../client";
import { CopyPrompt } from "@/components/forms";

export async function generateMetadata({ params }: PageProps<"/papers/[course]/[title]">): Promise<Metadata> {
  const { course, title } = await params;
  return { title: `${decodeURIComponent(course)} ${fullName(decodeURIComponent(title))}` };
}

const HASKELL_RULES = path.join(homedir(), ".claude/skills/haskell-marking/SKILL.md");

export default async function PastPaper({ params }: PageProps<"/papers/[course]/[title]">) {
  await requireUser();
  const { course, title } = await params, id = paperId({ course: decodeURIComponent(course), title: decodeURIComponent(title) });
  const paper = papers(["PPQs"]).find((p) => paperId(p) === id);
  if (!paper) notFound();
  const file = (role: string) => paper.files.find((f) => f.role === role && f.ok);
  const where = (role: string) => { const f = file(role); return f && path.join(path.resolve(STUDY_DIR), f.path); };
  const questions = file("Questions"), solutions = file("Solutions"), total = paperTotals()[id] ?? null;
  const { mark, feedback } = readMarking(markingText(paper)), name = fullName(paper.title);
  const reflection = readReflection(STUDY_DIR, paper);
  const answers = file("My answers"), script = answers && fileHref(answers);
  const [report, reflectionHtml] = await Promise.all([
    markedInLatex(paper) ? renderMath(feedbackHtml(feedback, script)) : typstHtml(feedback, script), typstHtml(reflection, script)]);
  const [summary, ...sections] = report.split(/(?=<h3>)/);
  const details = sections.join("");
  const instruction = script ? "The prompt includes your saved script." : "Add your script here first or attach your answers in the chat.";
  return (
    <>
      <RefreshOnReturn />
      <div className="crumbs"><Link href="/papers">Past papers</Link> › {paper.course}</div>
      <h1>{name}</h1>
      <CopyPrompt label="Copy marking prompt" hint={instruction}
        done={`Copied. Paste it into a new project chat. ${instruction}`} text={markingPrompt({
        course: paper.course, title: paper.title, total, saveTo: markingPath(paper), noFile: NO_FILE, scriptPath: scriptPath(paper), questions: where("Questions") ?? "missing, ask me for it",
        solutions: where("Solutions"), answers: where("My answers"), rules: /haskell/i.test(id) && existsSync(HASKELL_RULES) ? HASKELL_RULES : undefined,
      })}>
        {questions && <a className="btn out" href={fileHref(questions)} target="_blank">Open paper</a>}
        {solutions && <a className="btn out" href={fileHref(solutions)} target="_blank">Open solutions</a>}
        {script && <a className="btn out" href={script} target="_blank">Open my script</a>}
      </CopyPrompt>
      {!script && <AddScript save={uploadScript.bind(null, id)} />}
      <div className="paper-result">
        <MarkBox name={`${paper.course} ${name}`} label="Mark" total={total} mark={mark} save={saveMark.bind(null, id)} />
        <section>
          <h2>Feedback</h2>
          {feedback ? <div className="prose" dangerouslySetInnerHTML={{ __html: summary }} />
            : <p className="muted">None yet. It appears here after the paper is marked.</p>}
          {feedback && !mark && <p className="small muted">The feedback came without a mark, so type it in the box.</p>}
        </section>
      </div>
      <PaperReflection key={id} text={reflection} save={saveReflection.bind(null, id)}>
        <div className="prose" dangerouslySetInnerHTML={{ __html: reflectionHtml }} />
      </PaperReflection>
      {details && <div className="prose paper-report" dangerouslySetInnerHTML={{ __html: details }} />}
    </>
  );
}
