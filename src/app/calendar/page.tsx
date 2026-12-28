import type { Metadata } from "next";
import Link from "next/link";
import { saveStudyDay } from "@/app/study-actions";
import { StudyCalendar } from "@/components/study-calendar";
import { HOW_TO } from "@/components/study-prompt";
import { requireUser } from "@/lib/session";
import { daysBetween, daysToConfirm, tracksStudy, type CalendarDay } from "@/lib/study-days";
import { titleOf, type Title } from "@/lib/study-suggest";
import { addDays, dayOf, dayRange, monthOf, splitBlocks, totalHours, weekOf, type Block } from "@/lib/study-time";
import { studyTitles } from "@/lib/study-titles";

export const metadata: Metadata = { title: "Study calendar" };

const VIEWS = ["month", "week", "day"] as const;
const HOUR = 40; // px, in the week
const at = (day: string) => new Date(`${day}T12:00`);
const say = (day: string, how: Intl.DateTimeFormatOptions) => at(day).toLocaleDateString("en-GB", how);
const link = (view: string, day: string) => `/calendar?view=${view}&day=${day}`;
const hoursOf = (blocks: Block[] = []) => totalHours(splitBlocks(blocks, () => false));
/** "2♥" for hours I saved, "1.5 h?" for a guess, and both for a day I went on with after saving it. */
const amount = (d?: CalendarDay) => [hoursOf(d?.kept) > 0 && `${hoursOf(d?.kept)}♥`, hoursOf(d?.guessed) > 0 && `${hoursOf(d?.guessed)} h?`].filter(Boolean).join(" + ");

type Days = { days: string[]; found: Map<string, CalendarDay>; titles: Title[]; today: string };

/** Days side by side, from 9 am to 10 pm or as far as the blocks go. Dashed blocks are guesses I have not saved. */
function Week({ days, found, titles, today }: Days) {
  const shown = days.map((day) => ({ day, total: amount(found.get(day)), open: dayRange(day)[0], blocks: found.get(day)?.blocks ?? [], guessed: found.get(day)?.guessed ?? [] }));
  const times = shown.flatMap(({ open, blocks }) => blocks.flatMap((b) => [b.from - open, b.to - open])); // minutes after 4 am
  const first = Math.floor(Math.min(5 * 60, ...times) / 60), last = Math.ceil(Math.max(18 * 60, ...times) / 60);
  return (
    <div className="study-week" style={{ "--days": days.length, "--hour": `${HOUR}px`, "--hours": last - first } as React.CSSProperties}>
      <div className="study-cal">
        <div className="cal-row">
          <span />
          {shown.map(({ day, total }) => <Link key={day} href={link("day", day)} className={`cal-head${day === today ? " today" : ""}`}><b>{say(day, { weekday: "short", day: "numeric" })}</b>{total || "–"}</Link>)}
        </div>
        <div className="cal-row">
          <div className="cal-hours" aria-hidden>{Array.from({ length: last - first }, (_, i) => <span key={i}>{String((first + i + 4) % 24).padStart(2, "0")}:00</span>)}</div>
          {shown.map(({ day, open, blocks, guessed }) => (
            <Link key={day} href={link("day", day)} className="cal-column" aria-label={`Open ${say(day, { weekday: "long", day: "numeric", month: "long" })}`}>
              {blocks.map((b, i) => {
                const title = titleOf(b, titles) || "Study", time = [b.from, b.to].map((m) => new Date(m * 60_000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })).join("–");
                return <span key={i} className={`cal-block${guessed.includes(b) ? " guess" : ""}`} title={`${time} · ${title}`} style={{ top: ((b.from - open) / 60 - first) * HOUR, height: ((b.to - b.from) / 60) * HOUR }}><span style={{ WebkitLineClamp: Math.max(1, Math.floor((((b.to - b.from) / 60) * HOUR - 5) / 13.8)) }}>{title}</span></span>; // as many whole lines as fit
              })}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Whole weeks, greener with more hours. */
function Month({ days, found, titles, today, month }: Days & { month: string }) {
  return (
    <div className="study-month">
      {days.slice(0, 7).map((day) => <span key={day}>{say(day, { weekday: "short" })}</span>)}
      {days.map((day) => {
        const d = found.get(day), total = amount(d), names = [...new Set(d?.blocks.map((b) => titleOf(b, titles)).filter(Boolean))];
        return (
          <Link key={day} href={link("day", day)} className={`${day.startsWith(month) ? "" : "other"}${day === today ? " today" : ""}`} style={{ "--fill": Math.min(hoursOf(d?.kept), 8) * 6 } as React.CSSProperties}>
            <b>{Number(day.slice(8))}</b>
            {total && <small>{total}</small>}
            {names.slice(0, 2).map((name) => <small key={name} title={name}>{name}</small>)}
          </Link>
        );
      })}
    </div>
  );
}

/** When I studied, by month, week or day. Today and any day before it can be changed, and added to if the site noticed nothing. */
export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const asked = await searchParams, today = dayOf(new Date()), user = await requireUser();
  const view = VIEWS.find((v) => v === asked.view) ?? "week";
  const day = /^\d{4}-\d\d-\d\d$/.test(String(asked.day)) ? addDays(String(asked.day), 0) : today, month = day.slice(0, 7);
  const days = { month: monthOf, week: weekOf, day: (d: string) => [d] }[view](day);
  const [found, titles, waiting, tracking] = await Promise.all([daysBetween(user.id, days[0], days[days.length - 1]), studyTitles(user.id), daysToConfirm(user.id), tracksStudy(user.id)]);
  const step = (n: number) => (view === "month" ? addDays(`${month}-15`, 30 * n).slice(0, 7) + "-01" : addDays(day, view === "week" ? 7 * n : n));
  const mine = [...found.values()].filter((d) => view !== "month" || d.day.startsWith(month));
  const total = Math.round(mine.reduce((n, d) => n + hoursOf(d.kept), 0) * 100) / 100;
  const heading = view === "month" ? say(day, { month: "long", year: "numeric" }) : view === "day" ? say(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : `${say(days[0], { day: "numeric", month: "short" })} – ${say(days[6], { day: "numeric", month: "short", year: "numeric" })}`;
  const one = found.get(day), seen = one?.seen ?? 0, shared = { days, found, titles, today };
  return (
    <>
      <div className="row spread">
        <h1>Study calendar</h1>
        <nav className="toggles" aria-label="View">{VIEWS.map((v) => <Link key={v} href={link(v, day)} aria-current={v === view ? "page" : undefined}>{v[0].toUpperCase() + v.slice(1)}</Link>)}</nav>
      </div>
      <div className="row spread" style={{ margin: ".6rem 0" }}>
        <b>{heading}</b>
        <span className="row">
          <Link className="btn sm out" href={link(view, step(-1))} aria-label="Earlier">‹</Link>
          <Link className="btn sm out" href={link(view, today)}>Today</Link>
          <Link className="btn sm out" href={link(view, step(1))} aria-label="Later">›</Link>
        </span>
      </div>
      {view === "month" && <Month {...shared} month={month} />}
      {view === "week" && <Week {...shared} />}
      {view === "day" && (day > today ? <p className="card soft">This day is still to come.</p>
        : tracking && waiting[0]?.day === day ? <p className="card soft">This is the day in the question above.</p>
        : <><p className="small muted">{one?.saved ? "Saved." : one?.kept.length ? "Saved, except for what you did since." : one ? "Not saved yet." : day === today ? "The site has noticed nothing yet today." : "The site noticed nothing on this day."}
            {day === today && tracking && " You can save as often as you like: what you do afterwards is added here."} {HOW_TO}</p>
          <StudyCalendar key={`${day} ${seen}`} /* starts again when the site has noticed more */ day={day} guess={one?.blocks ?? []} titles={titles} save={saveStudyDay.bind(null, day, seen)} /></>)}
      {view !== "day" && <p className="small muted"><b>{total}♥</b> saved this {view}. Choose a day to change it. {[...found.values()].some((d) => d.guessed.length) && "“h?” is a guess you have not saved."}</p>}
    </>
  );
}
