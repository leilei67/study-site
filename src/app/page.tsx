import { Suspense } from "react";
import { currentMode, StudyMode } from "@/components/study-mode";
import { requireUser } from "@/lib/session";
import { getIndex, unitThumb, isCoding } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { Stats } from "@/components/statbar";
import { SimpleHome } from "@/components/simple-home";
import { simpleView } from "@/components/view";
import { UnitRows } from "@/components/unit-rows";
import { MonthsGrid } from "@/components/activity-grid";
import { activityFor } from "@/lib/activity";
import { UpdateNotice } from "@/components/updates";
import { DailyPoints } from "@/components/daily-points";
import { dailyPoints, levelHistory } from "@/lib/profile-stats";
import { arrange } from "@/lib/unit-list";
import { unitList } from "@/lib/unit-store";

export default async function Dashboard() {
  const user = await requireUser();
  const mode = await currentMode(), simple = await simpleView();
  const { byUnit, psets, marks, papers, upsolved, blitzed, studied, stats } = await progressFor(user);
  const history = levelHistory([...byUnit.values()].map((p) => p.unit), [...psets, ...studied], marks, [...papers, ...upsolved, ...blitzed]);
  const activity = await activityFor(user.id);
  const { order, dropped } = await unitList(user.id);
  const units = getIndex().books.flatMap((b) => b.chapters.flatMap((c) => c.units.flatMap(({ code }) => {
    const prog = byUnit.get(code);
    if (!prog || (!simple && (prog.unit.mode ?? "nonuni") !== mode)) return []; // the simple view lists both kinds together
    const { unit, clubs, status, solved } = prog;
    return [{
      code, book: b.title, suit: mode === "uni" ? "♠" : "♣", chapter: unit.chapter,
      title: c.units.length > 1 ? unit.title : unit.chapterTitle, // a chapter's units need names of their own
      thumb: unitThumb(unit), pdf: unit.hasPdf, coding: isCoding(unit),
      clubs, target: unit.target[0], max: unit.total, status,
      problems: unit.problems.map(({ code, title, n, required }) => ({ code, title, n, required, solved: solved.has(code) })),
    }];
  })));
  const isDropped = (u: { code: string }) => dropped.includes(u.code);
  if (simple) return <><Suspense><UpdateNotice /></Suspense><SimpleHome books={arrange(units.filter((u) => !isDropped(u)), order)} /></>;
  return (
    <>
      <Suspense><UpdateNotice /></Suspense>
      <Stats stats={stats} />
      <UnitRows books={arrange(units.filter((u) => !isDropped(u)), order)} dropped={units.filter(isDropped)} mode={<StudyMode mode={mode} />} />
      <div className="showing-up">
        <section><h2>Points per day · last 2 weeks</h2><DailyPoints days={dailyPoints(history, new Date())} /></section>
        <section><h2>Days you showed up</h2><MonthsGrid counts={activity} /></section>
      </div>
    </>
  );
}
