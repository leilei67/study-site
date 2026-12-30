import Link from "next/link";
import { CopyPrompt, CopySmall } from "@/components/forms";
import { paperHref, STUDY_DIR } from "@/lib/library";
import { readArchive, londonDay } from "@/lib/learner/paper-store";
import { categories, entriesOf, paperBrief, profile, progress, type Entry } from "@/lib/learner/papers";
import { chatName, type Mark } from "@/lib/paper-marks";
import { requireUser } from "@/lib/session";
import { transcriptHref, partAnchor } from "@/lib/learner/transcript";
import { RefreshOnReturn } from "../papers/client";
import { Views } from "./views";
import "./review.css";

export const metadata = { title: "AI dashboard" };
const score = (m: Mark) => m.score + "/" + m.total;
const name = (p: Entry) => chatName(p.course,p.title) + " · " + p.part;
const date = (d: string) => new Date(d).toLocaleDateString("en-GB", {day:"numeric", month:"short",year:"numeric",timeZone:"UTC"});
const task = (p: Entry) => [
  "Give me one original exam-style exercise on " + p.topic + " in " + p.course + ". Do not reuse past-paper questions.",
  "Focus on this observation from my attempt — " + p.evidence,
  ...(p.reviews?.length ? ["My latest follow-up — " + p.reviews.at(-1)!.note] : []),
  "Wait for my working. Give hints first. Keep the original paper and its solutions private.",
  "After assessing my attempt, use study-site/skills/learning.md to append a retest to " + name(p) + " in Study Suite, recording assistance accurately. Leave original marks alone."
].join("\n");

function Evidence({rows}: {rows: Entry[]}) {
  return <div className="ai-evidence">{rows.map(p => <div key={JSON.stringify([p.course,p.title,p.part])}>
    <Link href={paperHref(p)}>{name(p)}</Link> · {score(p)}{p.page && " · p. " + p.page}
    {p.transcript && <> · <Link href={transcriptHref(p) + "#" + partAnchor(p.part)}>My working</Link></>}
    <div>{p.evidence}</div>
    <div className="muted small">{p.issue || "Full credit"}{p.help && p.help !== "unknown" ? " · " + p.help : ""}{p.reviews?.length ? " · " + progress(p).state : ""}</div>
    {p.hypothesis && <div><em>Unconfirmed explanation</em> · {p.hypothesis}</div>}
    {p.reviews?.map((r,i) => <p className="small" key={i}>{date(r.date)} · {r.kind} · {r.result}{r.help !== "unknown" ? " · " + r.help : ""} — {r.note}</p>)}
  </div>)}</div>;
}

type Topic = ReturnType<typeof profile>["gaps"][number];
function Topics({topics, strong, scale = 1}: {topics: Topic[]; strong?: boolean; scale?: number}) {
  if (!topics.length) return <p className="muted">No matching evidence yet.</p>;
  return topics.map(t => <details className="ai-fold" key={JSON.stringify([t.course,t.topic])}>
    <summary className="ai-topic"><span><b>{t.topic}</b> <span className="muted">{t.course}</span></span>
      <span className={strong ? "ai-meter good" : "ai-meter"} aria-hidden="true"><span style={{width: ((strong ? t.full : t.lost) / (strong ? t.rows.length : scale))*100+"%"}} /></span>
      <span className="ai-stat">{strong ? t.full + "/" + t.rows.length + " full" : "−" + t.lost + (t.lost === 1 ? " mark" : " marks")} · {(strong ? t.count : t.misses) === 1 ? "1 paper" : (strong ? t.count : t.misses) + " papers"}</span>
    </summary><Evidence rows={t.rows} />
  </details>);
}

export default async function Dashboard({searchParams}: {searchParams: Promise<{course?:string}>}) {
  await requireUser();
  const all = readArchive(STUDY_DIR), today = londonDay(), selected = (await searchParams).course;
  const courses = [...new Set(all.map(p => p.course))].sort();
  const course = selected && courses.includes(selected) ? selected : "";
  const data = profile(all,today,course);
  const {papers, entries, gaps, strengths, review} = data;
  const issues = categories.map(label => ({label,rows:entries.filter(e => e.issue === label)}))
    .filter(g => g.rows.length).sort((a,b) => b.rows.length-a.rows.length);
  const scale = Math.max(1,...gaps.map(t => t.lost));
  const reviewed = review.filter(e => e.reviews?.length);
  const indexed = papers.filter(p => p.parts.length).length;
  const tasks = data.next.slice(0,3);
  const latest = papers.find(p => p.transcript);
  const retained = review.filter(e => e.state === "Retained").length;
  return <div className="ai-review">
    <RefreshOnReturn />
    <div className="row spread"><h1>AI dashboard</h1><span className="badge">Experimental</span></div>
    <p className="ai-sub muted">{indexed} of {papers.length} papers analysed · {review.length} parts · Saved locally</p>
    <nav className="ai-courses" aria-label="Filter papers by course">{["",...courses].map(c =>
      <Link key={c} href={c ? "/ai?course="+encodeURIComponent(c) : "/ai"} aria-current={course===c ? "page" : undefined}>{c||"All"}</Link>)}</nav>
    {latest && <Link className="ai-latest" href={transcriptHref(latest)}>Read my {chatName(latest.course,latest.title)} transcript <span aria-hidden="true">→</span></Link>}
    <Views>
      <section>
        <h2 id="practice">Next practice</h2>
        {tasks.length ? <p className="ai-sub muted">Paste a prompt into chat for a new exercise. Try it before asking for a hint.</p> :
          <p>Use a paper’s marking prompt to start tracking your strengths and mistakes. <Link href="/papers">Open past papers</Link></p>}
        {tasks.map(p => <section className="ai-task" key={name(p)}>
          <div><strong>{p.topic}</strong>
            <div className="small"><Link href={paperHref(p)}>{name(p)}</Link> · {score(p)} · {p.due <= today ? "Due now" : date(p.due)}</div>
            {p.transcript && <Link className="small" href={transcriptHref(p) + "#" + partAnchor(p.part)}>My working</Link>}
            <div className="ai-observation">{p.reviews?.at(-1)?.note ?? p.evidence}</div>
          </div><CopySmall text={task(p)} label="Copy prompt" />
        </section>)}
        {!!entries.length && <><details className="ai-fold"><summary>Review schedule · {data.next.length} topics</summary>
          {data.next.map(p => <div className="ai-task" key={name(p)}><div>{p.course} · {p.topic}<div className="small muted">{p.state} · {date(p.due)}</div></div><CopySmall text={task(p)} label="Copy prompt" /></div>)}
        </details>
        <h2>Brief for a new chat</h2>
        <CopyPrompt label="Copy practice brief" hint="Only the short profile goes into the brief. You can inspect it below." done="Copied. Paste it into a study chat." text={paperBrief(data)} />
        </>}
      </section>
      <section>
        <h2 id="patterns">Patterns in your first attempts</h2>
        <p className="muted small">Open a topic to see what earned or lost marks. Recurring gaps come first.</p>
        <h3>Where marks went</h3>
        <Topics scale={scale} topics={gaps.slice(0,5)} />
        {gaps.length>5 && <details className="ai-fold"><summary>Other topics ({gaps.length-5})</summary><Topics scale={scale} topics={gaps.slice(5)} /></details>}
        <h3>Strengths</h3>
        <p className="small muted">Full-credit parts out of all attempts on each topic. A later independent check tests retention.</p>
        <Topics topics={strengths.slice(0,5)} strong />
        {strengths.length>5 && <details className="ai-fold"><summary>Other full-credit work ({strengths.length-5})</summary><Topics topics={strengths.slice(5)} strong /></details>}
        <h3>Types of mistake</h3>
        {issues.map(g => <details className="ai-fold" key={g.label}><summary>{g.label} · {g.rows.length} {g.rows.length===1?"part":"parts"}
          <span className="ai-stat">{new Set(g.rows.map(p => p.course)).size} {new Set(g.rows.map(p => p.course)).size===1?"course":"courses"}</span>
        </summary><Evidence rows={g.rows} /></details>)}
      </section>
      <section>
        <h2 id="progress">Follow-ups</h2>
        <p>{reviewed.length} parts reviewed · {retained} retained</p>
        <p className="muted small">A paper’s upsolved total stays separate. Retained means a correct independent attempt followed by a correct independent retest at least seven days later.</p>
        {reviewed.length ? <Evidence rows={reviewed} /> : <p>No individual follow-ups recorded yet.</p>}
      </section>
      <section>
        <h2 id="archive">Paper archive</h2>
        <p className="small muted">Scores without part records stay here. Open a transcript to see your original working without the examiner’s corrections.</p>
        {papers.map(p => <section key={paperHref(p)} className="ai-paper">
          <div className="row spread"><Link href={paperHref(p)}><strong>{chatName(p.course,p.title)}</strong></Link>
            <span>{score(p.original)} original {p.upsolved && <span className="ai-up"> · {score(p.upsolved)} upsolved</span>}</span></div>
          <div className="row small muted">{p.script && <span>Script saved</span>}{p.reflection && <span>Reflection</span>}
            {p.transcript && <Link href={transcriptHref(p)}>Open transcript</Link>}
            {!p.parts.length && <span>{p.warning || "No part record"}</span>}</div>
          {!!p.parts.length && <details><summary>View breakdown</summary><Evidence rows={entriesOf(p)}/></details>}
        </section>)}
        {!papers.length && <Link href="/papers">Open past papers</Link>}
      </section>
    </Views>
  </div>;
}
