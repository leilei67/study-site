import Link from "next/link";
import { dayName, DayLines } from "@/components/day-lines";
import { getUnit } from "@/lib/content";
import { fileTitles, type MarkedPaper } from "@/lib/library";
import { chatName } from "@/lib/paper-marks";
import { duration } from "@/lib/study-time";
import { between, lastDays, lastWeeks, subjectColor, timeBySubject } from "@/lib/subjects";
import { Timeframe } from "./timeframe";

/** Past papers by the day they were first marked, upsolved or blitzed, and time by subject: only what I confirmed on the calendar (checkedTime in lib/study-days.ts), never a guess. */
export function TimeTracking({ papers, spent, now }: { papers: MarkedPaper[]; spent: Map<string, { hours: number }>; now: Date }) {
  const subjects = [...new Set(fileTitles("PPQs").map((p) => p.course))], color = (s: string) => subjectColor(s, subjects);
  const name = (p: MarkedPaper) => chatName(p.course, p.title);
  // By day while the days still fit beside each other, and by week after that.
  const graph = (weeks: number, daily: boolean) => {
    const starts = daily ? lastDays(now, 7 * weeks) : lastWeeks(now, weeks), done = between(papers, starts);
    return <DayLines label={`Past papers done ${daily ? `on each of the last ${7 * weeks} days` : `in each of the last ${weeks} weeks`}`}
      slots={starts.map((date, i) => {
        const today = daily && i === starts.length - 1, list = done[i].map((p) => (daily ? name(p) : `${dayName(p.at)}: ${name(p)}`));
        return { date, today, says: [daily ? dayName(date, today) : `Week from ${dayName(date)}`, ...(list.length ? list : ["No papers"])].join("\n") };
      })}
      lines={subjects.map((s) => {
        const values = done.map((list) => list.filter((p) => p.course === s).length), n = values.reduce((a, b) => a + b, 0);
        return { name: s, color: color(s), values, legend: `${s}: ${n} paper${n === 1 ? "" : "s"}` };
      })} />;
  };
  const time = timeBySubject(spent, subjects, (code) => getUnit(code)?.course), most = Math.max(...time.map((t) => t.hours));
  return (
    <section className="roundbox" id="time-tracking">
      <h2>Time Tracking</h2>
      <div className="showing-up">
        <section><Timeframe start={2} graphs={[1, 2, 4, 8, 12].map((weeks) => ({ weeks, title: `Past papers per ${weeks <= 4 ? "day" : "week"}`, graph: graph(weeks, weeks <= 4) }))} /></section>
        <section>
          <h3>Time on each subject · so far</h3>
          {most > 0 && <ul className="subject-time">{time.map((t) => (
            <li key={t.subject} className={color(t.subject)}>
              <span>{t.subject}</span>
              <span className="track" aria-hidden><i style={{ width: `${(100 * t.hours) / most}%` }} /></span>
              <span className="small">{duration(t.hours)}</span>
            </li>
          ))}</ul>}
          <p className="notice">{most > 0 ? "Units, sheets and past papers, on the days you confirmed." : <>Nothing confirmed yet. Time counts here once you save its day on the <Link href="/calendar">study calendar</Link>.</>}</p>
        </section>
      </div>
      <p className="notice">A paper counts once, on the day you first saved its mark, upsolved mark or blitz mark. Choose a day to see which papers.</p>
    </section>
  );
}
