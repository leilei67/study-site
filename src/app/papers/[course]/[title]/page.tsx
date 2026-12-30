import type { Metadata } from "next";
import { transcriptHref } from "@/lib/learner/transcript";
import { transcriptPath } from "@/lib/learner/paper-store";
import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fileHref, folderPath, markedInLatex, markingText, paperHref, paperId, papers, paperTotals, readHref, STUDY_DIR } from "@/lib/library";
import { haskellStarter } from "@/lib/haskell-starter";
import { readWork } from "@/lib/haskell-work";
import { HaskellWork } from "../../haskell-work";
import { canBlitz, readBlitz } from "@/lib/paper-blitz";
import { markingMessage } from "@/lib/marking-message";
import { feedbackHtml, fullName, readMarking } from "@/lib/paper-marking";
import { readReflection } from "@/lib/paper-reflection";
import { readUpsolved } from "@/lib/paper-upsolved";
import { renderMath } from "@/lib/rich";
import { requireUser } from "@/lib/session";
import { typstHtml } from "@/lib/typst";
import { saveBlitz, saveMark, saveReflection, saveUpsolved, uploadScript } from "../../actions";
import { AddScript, MarkBox, PaperReflection, RefreshOnReturn } from "../../client";
import { CopyPrompt } from "@/components/forms";

export async function generateMetadata({ params }: PageProps<"/papers/[course]/[title]">): Promise<Metadata> {
  const { course, title } = await params;
  return { title: `${decodeURIComponent(course)} ${fullName(decodeURIComponent(title))}` };
}

export default async function PastPaper({ params }: PageProps<"/papers/[course]/[title]">) {
  await requireUser();
  const { course, title } = await params, id = paperId({ course: decodeURIComponent(course), title: decodeURIComponent(title) });
  const paper = papers(["PPQs"]).find((p) => paperId(p) === id);
  if (!paper) notFound();
  const starter = haskellStarter(STUDY_DIR, paper), starterUrl = paperHref(paper) + "/starter";
  const work = starter && readWork(starter);
  const file = (role: string) => paper.files.find((f) => f.role === role && f.ok);
  const questions = file("Questions"), solutions = file("Solutions"), total = paperTotals()[id] ?? null;
  const { mark, feedback } = readMarking(markingText(paper)), blitz = readBlitz(STUDY_DIR, paper), name = fullName(paper.title);
  const upsolved = readUpsolved(STUDY_DIR, paper), reflection = readReflection(STUDY_DIR, paper);
  const answers = file("My answers"), script = answers && fileHref(answers), transcribed = existsSync(transcriptPath(STUDY_DIR, paper));
  const [marked, blitzReport, reflectionHtml] = await Promise.all([
    markedInLatex(paper) ? renderMath(feedbackHtml(feedback, script)) : typstHtml(feedback, script), typstHtml(blitz.feedback, script), typstHtml(reflection, script)]);
  const report = feedback ? marked : blitzReport; // a blitz's report has the page to itself until there is a real one
  const [summary, ...sections] = report.split(/(?=<h3>)/);
  const details = sections.join("");
  const instruction = work?.changed ? "The prompt uses your last saved code. Save any edits before copying."
    : script ? "The prompt includes your saved script."
    : work ? "Save your code here or in your work folder before copying the marking prompt."
    : transcribed ? "Attach your answers in the chat."
    : "Add your script here first or attach your answers in the chat.";
  return (
    <>
      <RefreshOnReturn />
      <div className="crumbs"><Link href="/papers">Past papers</Link> › {paper.course}</div>
      <h1>{name}</h1>
      {starter && questions && (
        <section className="card" aria-label="Haskell test files">
          <div className="row spread">
            <strong>{starter.topic}</strong>
            <div className="row">
              <a className="btn sm out" href={readHref(questions)} target="_blank">Open spec</a>
              {!starter.missing.length && <a className="btn sm" href={starterUrl} download>Download clean ZIP</a>}
            </div>
          </div>
          <HaskellWork key={id} title={paper.title} modules={work?.modules.map(({ name, text }) => ({ name, text }))} changed={work?.changed} />
          {starter.hasTests && <p className="small muted">Save your code, then run <code>cabal test</code> in <strong>My work</strong> to check it against the supplied tests.</p>}
        </section>
      )}
      <CopyPrompt label="Copy marking prompt" hint={instruction}
        done={`Copied. Paste it into a new project chat. ${instruction}`} text={markingMessage(paper)}>
        {questions && !starter && <a className="btn out" href={readHref(questions)} target="_blank">Open paper</a>}
        {solutions && <a className="btn out" href={readHref(solutions)} target="_blank">{starter?.year === "2026" ? "Worked solutions (unofficial)" : "Open solutions"}</a>}
        {starter?.year === "2026" && existsSync(path.join(folderPath(paper), "Sudoku2026.zip")) &&
          <a className="btn out" href={starterUrl + "?solutions=1"} download>Download solution code</a>}
        {script && <a className="btn out" href={script} target="_blank">Open my script</a>}
      </CopyPrompt>
      {!script && !transcribed && !work?.changed && <AddScript save={uploadScript.bind(null, id)} />}
      {transcribed && <div className="row small"><Link href={transcriptHref(paper)}>Read my transcript</Link></div>}
      <div className="paper-result">
        <div className="paper-marks">
          <MarkBox name={`${paper.course} ${name}`} label="Upsolved mark" total={total ?? mark?.total ?? blitz.mark?.total ?? null}
            mark={upsolved} other={mark ?? blitz.mark} isUpsolved isBlitz={!mark && !!blitz.mark} save={saveUpsolved.bind(null, id)} />
          <MarkBox name={`${paper.course} ${name}`} label="Mark" total={total} mark={mark} other={upsolved} save={saveMark.bind(null, id)} />
          {canBlitz(paper) && <MarkBox name={`${paper.course} ${name}`} label="Blitz mark" total={total ?? mark?.total ?? null} mark={blitz.mark} isBlitz save={saveBlitz.bind(null, id)} />}
        </div>
        <section>
          <h2>{!feedback && blitz.feedback ? "Blitz feedback" : "Feedback"}</h2>
          {report ? <div className="prose" dangerouslySetInnerHTML={{ __html: summary }} />
            : <p className="muted">None yet. It appears here after the paper is marked.</p>}
          {feedback && !mark && <p className="small muted">The feedback came without a mark, so type it in the box.</p>}
        </section>
      </div>
      <PaperReflection key={id} text={reflection} save={saveReflection.bind(null, id)}>
        <div className="prose" dangerouslySetInnerHTML={{ __html: reflectionHtml }} />
      </PaperReflection>
      {details && <div className="prose paper-report" dangerouslySetInnerHTML={{ __html: details }} />}
      {feedback && blitz.feedback && <details><summary>Blitz feedback</summary><div className="prose paper-report" dangerouslySetInnerHTML={{ __html: blitzReport }} /></details>}
    </>
  );
}
