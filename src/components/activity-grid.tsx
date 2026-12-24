import { dayKey } from "@/lib/activity";
import { lastTwoMonths } from "@/lib/profile-stats";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["", "Mon", "", "Wed", "", "Fri", ""]; // shown on /profile only
const level = (n: number) => (n === 0 ? "" : n <= 2 ? "l1" : n <= 5 ? "l2" : n <= 10 ? "l3" : "l4");

const about = (n: number, d: Date) => `${n} action${n === 1 ? "" : "s"} on ${d.toDateString()}`;

/** The dashboard's grid: last month and this month as small calendars, weeks from Monday. Days still to come are outlines. */
export function MonthsGrid({ counts }: { counts: Map<string, number> }) {
  const now = new Date(), today = dayKey(now), months = lastTwoMonths(now);
  const active = months.flat().filter((d) => counts.has(dayKey(d))).length;
  return (
    <div className="activity two-months">
      <div className="row">
        {months.map((days) => (
          <div key={dayKey(days[0])} className="month">
            <h3>{days[0].toLocaleDateString("en-GB", { month: "long" })}</h3>
            <div className="week-days" aria-hidden>{[..."MTWTFSS"].map((d, i) => <span key={i}>{d}</span>)}</div>
            <div className="month-days">
              {days.map((d, i) => {
                const key = dayKey(d), n = counts.get(key) ?? 0;
                return <div key={key} className={`day ${level(n)}${key === today ? " today" : key > today ? " ahead" : ""}`} title={key > today ? d.toDateString() : about(n, d)}
                  style={i ? undefined : { gridColumnStart: (d.getDay() + 6) % 7 + 1 }} />;
              })}
            </div>
          </div>
        ))}
      </div>
      <Foot>{active} day{active === 1 ? "" : "s"} active</Foot>
    </div>
  );
}

function Foot({ children }: { children: React.ReactNode }) {
  return (
    <div className="foot">
      <span>{children}</span>
      <span>Less <span className="legend-sq">{["", "l1", "l2", "l3", "l4"].map((l) => <span key={l} className={`day ${l}`} />)}</span> More</span>
    </div>
  );
}

/** GitHub-style grid of the last 53 weeks; one column per week, Sunday at the top. */
export function ActivityGrid({ counts }: { counts: Map<string, number> }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - 7 * 52 - today.getDay());
  const days: Date[] = [];
  for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  const weeks = Math.ceil(days.length / 7);
  const monthAt = Array.from({ length: weeks }, (_, w) => {
    const d = days[w * 7];
    const prev = w > 0 ? days[(w - 1) * 7] : null;
    return d && (!prev || prev.getMonth() !== d.getMonth()) ? MONTHS[d.getMonth()] : "";
  });
  const active = days.filter((d) => (counts.get(dayKey(d)) ?? 0) > 0).length;
  return (
    <div className="activity">
      <div className="months">{monthAt.map((m, i) => <span key={i}>{monthAt.slice(i + 1, i + 3).some(Boolean) ? "" : m}</span>)}</div>
      <div className="grid7">
        {days.map((d, i) => {
          const n = counts.get(dayKey(d)) ?? 0;
          return <div key={dayKey(d)} className={`day ${level(n)}`} title={about(n, d)}>{i < 7 && WEEKDAYS[i] && <span className="weekday">{WEEKDAYS[i]}</span>}</div>;
        })}
      </div>
      <Foot>{active} day{active === 1 ? "" : "s"} active in the last year</Foot>
    </div>
  );
}
