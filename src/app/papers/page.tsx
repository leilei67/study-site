import type { Metadata } from "next";
import Link from "next/link";
import { markingText, paperHref, paperId, papers, paperTotals, readHref, STUDY_DIR, type Paper } from "@/lib/library";
import { readBlitz } from "@/lib/paper-blitz";
import { fullName, readMarking } from "@/lib/paper-marking";
import { average, BLITZ_GOAL, shortName, SITTINGS, sittingOf } from "@/lib/paper-marks";
import { readUpsolved } from "@/lib/paper-upsolved";
import { hiddenFromPapers } from "@/lib/papers-view";
import { requireUser } from "@/lib/session";
import { saveFirstMark, saveMark, saveMarkAfterBlitz, saveUpsolved, setShown } from "./actions";
import { MarkBox, RefreshOnReturn, View } from "./client";

const TITLE = { January: "January tests", Interim: "Interim tests", May: "May exams", Other: "Other papers" };
const SAVE = { mark: saveMark, upsolved: saveFirstMark, both: saveUpsolved, blitz: saveMarkAfterBlitz }; // by the marks a paper has
const resit = (p: Paper) => Number(/resit/i.test(p.title));
const link = (p: Paper, role: string) => { const f = p.files.find((f) => f.role === role && f.ok); return f && readHref(f); };

export const metadata: Metadata = { title: "Past papers" };

export default async function PastPapers() {
  await requireUser();
  const all = papers(["PPQs"]), totals = paperTotals(), hidden = await hiddenFromPapers();
  const typeKey = (p: Paper) => `type/${sittingOf(p.title)}`, courseKey = (p: Paper) => `course/${p.course}`;
  const visible = all.filter((p) => !hidden.includes(typeKey(p)) && !hidden.includes(courseKey(p)));
  const marks = new Map(all.map((p) => [paperId(p), readMarking(markingText(p)).mark]));
  const markOf = (p: Paper) => marks.get(paperId(p)) ?? null;
  const upsolved = new Map(visible.map((p) => [paperId(p), readUpsolved(STUDY_DIR, p)]));
  const blitzed = new Map(visible.map((p) => [paperId(p), readBlitz(STUDY_DIR, p).mark]));
  const summary = (list: Paper[]) => {
    const mean = average(list.flatMap((p) => markOf(p) ?? [])), done = list.filter((p) => markOf(p) || upsolved.get(paperId(p)) || blitzed.get(paperId(p)));
    return `${done.length} of ${list.length} done${mean === null ? "" : ` · average ${mean}%`}`;
  };
  return (
    <>
      <RefreshOnReturn />
      <div className="row spread">
        <h1>Past papers</h1>
        {all.length > 0 && <View hidden={hidden} save={setShown} groups={[
          { name: "Types", options: SITTINGS.filter((s) => all.some((p) => sittingOf(p.title) === s)).map((s) => ({ key: `type/${s}`, label: TITLE[s] })) },
          { name: "Courses", options: [...new Set(all.map((p) => p.course))].map((c) => ({ key: `course/${c}`, label: c })) },
        ]} />}
      </div>
      {all.length ? <p className="muted small">Open a paper to get it marked, or type your mark and press Enter. Clear the box to remove it. Get more <Link href="/get">from Imperial</Link> or <Link href="/papers/add">add your own</Link>.{[...upsolved.values()].some(Boolean) && <> <b className="upsolved-key">Purple</b> means upsolved.</>}{[...blitzed.values()].some(Boolean) && <> <b className="blitz-key">Blue</b> means a <span title={`${BLITZ_GOAL}% of the marks in under half the time`}>blitz</span>.</>}</p>
        : <div className="card soft"><p>No papers yet.</p><div className="row"><Link className="btn" href="/papers/add">Add your own papers</Link><Link className="btn out" href="/get">Get Imperial’s papers</Link></div></div>}
      {all.length > 0 && !visible.length && <p className="card soft">Every paper is hidden. Tick a type and a course under “View”.</p>}
      {SITTINGS.map((sitting) => {
        const here = visible.filter((p) => sittingOf(p.title) === sitting);
        if (!here.length) return null;
        return (
          <section key={sitting} className="sitting">
            <div className="sitting-head"><h2>{sitting === "Other" && here.length === visible.length ? "Papers" : TITLE[sitting]}</h2><span className="muted small">{summary(here)}</span></div>
            <div className="mark-courses">{[...new Set(here.map((p) => p.course))].map((course) => {
              const mine = here.filter((p) => p.course === course).sort((a, b) => resit(a) - resit(b)); // newest first, resits last
              return (
                <div key={course} className={`mark-course${mine.length < 3 ? " few" : ""}`}>
                  <div className="mark-course-head"><h3>{course}</h3>{mine.length > 2 && <span className="muted small">{summary(mine)}</span>}</div>
                  <div className={`marks${mine.some((p) => shortName(p.title).length > 12) ? " wide" : ""}`}>
                    {mine.map((p) => {
                      const id = paperId(p);
                      const mark = markOf(p), up = upsolved.get(id) ?? null; // it takes the place of the real mark, which is on the paper's page
                      const blitz = mark ? null : blitzed.get(id) ?? null; // it stands in for a real mark until there is one
                      const has = up ? (mark ? "both" : "upsolved") : blitz ? "blitz" : "mark";
                      return <MarkBox key={`${id} ${has}`} name={`${course} ${fullName(p.title)}`} label={shortName(p.title)} total={totals[id] ?? null}
                        mark={up ?? mark ?? blitz} other={up && (mark ?? blitz)} isUpsolved={!!up} isBlitz={!!blitz} href={paperHref(p)} solutions={link(p, "Solutions")}
                        save={SAVE[has].bind(null, id)} />;
                    })}
                  </div>
                </div>
              );
            })}</div>
          </section>
        );
      })}
    </>
  );
}
