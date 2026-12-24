import { Tips } from "@/app/profile/tips";
import type { DayPoints } from "@/lib/profile-stats";

const SUITS = [["spades", "♠", "uni", "c-spade"], ["clubs", "♣", "non-uni", "c-club"]] as const;
const W = 360, H = 176, LEFT = 26, RIGHT = W - 2, TOP = 8, BOTTOM = H - 32;

/** The ♠ and ♣ earned on each of the last days: a dot per day joined by lines, in the style of the graph on /profile. */
export function DailyPoints({ days }: { days: DayPoints[] }) {
  const most = Math.max(4, ...days.flatMap((d) => [d.spades, d.clubs]));
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => most / s <= 5) ?? 200, max = Math.ceil((most + step / 4) / step) * step; // the top dot stays inside the frame
  const slot = (RIGHT - LEFT) / days.length, x = (i: number) => LEFT + (i + .5) * slot, y = (n: number) => BOTTOM - ((BOTTOM - TOP) * n) / max;
  const total = (key: "spades" | "clubs") => days.reduce((n, d) => n + d[key], 0);
  const drawn = [...SUITS].sort(([a], [b]) => total(a) - total(b)); // the lines meet at 0, so the suit with more points goes on top
  return (
    <Tips className="daily-points">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Spades and clubs earned on each of the last ${days.length} days`}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((n) => <g key={n}>
          <line className="grid-line" x1={LEFT} x2={RIGHT} y1={y(n)} y2={y(n)} /><text x={LEFT - 6} y={y(n) + 4} textAnchor="end">{n}</text>
        </g>)}
        {days.map((d, i) => <line key={+d.date} className="grid-line" x1={x(i)} x2={x(i)} y1={TOP} y2={BOTTOM} />)}
        <rect className="frame-line" x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
        {drawn.map(([key, , , color]) => <path key={key} className={color} d={days.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d[key])}`).join("")} />)}
        {days.map((d, i) => {
          const today = i === days.length - 1;
          const says = `${d.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}${today ? " (today)" : ""}\n${SUITS.map(([key, suit, name]) => `${d[key]}${suit} ${name}`).join("\n")}`;
          return (
            <g key={+d.date} className="one-day" tabIndex={0} role="img" aria-label={says} data-tip={says}>
              <rect className="hit" x={x(i) - slot / 2} y={TOP} width={slot} height={H - TOP} />
              {drawn.map(([key, , , color]) => <circle key={key} className={color} cx={x(i)} cy={y(d[key])} r={2.8} />)}
              <text className={today ? "today" : undefined} x={x(i)} y={BOTTOM + 14} textAnchor="middle">{d.date.getDate()}</text>
              {(i === 0 || d.date.getDate() === 1) && <text x={x(i)} y={BOTTOM + 28} textAnchor="middle">{d.date.toLocaleDateString("en-GB", { month: "short" })}</text>}
            </g>
          );
        })}
      </svg>
      <ul>{SUITS.map(([key, suit, name, color]) => (
        <li key={key}><i className={color} aria-hidden />{suit} {name}: {days.filter((d) => d[key] > 0).length} of {days.length} days</li>
      ))}</ul>
    </Tips>
  );
}
