import type { Metadata } from "next";
import { fileHref, markingText, paperHref, paperId, papers, paperTotals, STUDY_DIR, type Paper } from "@/lib/library";
import { fullName, readMarking } from "@/lib/paper-marking";
import { average, shortName, SITTINGS, sittingOf } from "@/lib/paper-marks";
import { requireUser } from "@/lib/session";
import { saveMark } from "./actions";
import { MarkBox, RefreshOnReturn } from "./client";

const TITLE = { January: "January tests", Interim: "Interim tests", May: "May exams", Other: "Other papers" };
const resit = (p: Paper) => Number(/resit/i.test(p.title));
const link = (p: Paper, role: string) => { const f = p.files.find((f) => f.role === role && f.ok); return f && fileHref(f); };

export const metadata: Metadata = { title: "Past papers" };

export default async function PastPapers() {
  await requireUser();
  const all = papers(["PPQs"]), totals = paperTotals();
  const marks = new Map(all.map((p) => [paperId(p), readMarking(markingText(p)).mark]));
  const markOf = (p: Paper) => marks.get(paperId(p)) ?? null;
  const summary = (list: Paper[]) => {
    const got = list.flatMap((p) => markOf(p) ?? []), mean = average(got);
    return `${got.length} of ${list.length} done${mean === null ? "" : ` · average ${mean}%`}`;
  };
  return (
    <>
      <RefreshOnReturn />
      <h1>Past papers</h1>
      {all.length ? <p className="muted small">Open a paper to get it marked, or type your mark and press Enter. Clear the box to remove it.</p>
        : <p className="card soft">No papers yet. Put them in <code>{STUDY_DIR}/PPQs/&lt;course&gt;</code>, named like “2025 May Exam - Questions.pdf”.</p>}
      {SITTINGS.map((sitting) => {
        const here = all.filter((p) => sittingOf(p.title) === sitting);
        if (!here.length) return null;
        return (
          <section key={sitting} className="sitting">
            <div className="sitting-head"><h2>{TITLE[sitting]}</h2><span className="muted small">{summary(here)}</span></div>
            <div className="mark-courses">{[...new Set(here.map((p) => p.course))].map((course) => {
              const mine = here.filter((p) => p.course === course).sort((a, b) => resit(a) - resit(b)); // newest first, resits last
              return (
                <div key={course} className={`mark-course${mine.length < 3 ? " few" : ""}`}>
                  <div className="mark-course-head"><h3>{course}</h3>{mine.length > 2 && <span className="muted small">{summary(mine)}</span>}</div>
                  <div className="marks">
                    {mine.map((p) => {
                      const id = paperId(p);
                      return <MarkBox key={id} name={`${course} ${fullName(p.title)}`} label={shortName(p.title)} total={totals[id] ?? null}
                        mark={markOf(p)} href={paperHref(p)} solutions={link(p, "Solutions")}
                        save={saveMark.bind(null, id)} />;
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
