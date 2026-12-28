import { Tips } from "@/app/profile/tips";

/** `color` is a class that sets --suit. */
export type Line = { name: string; color: string; legend: string; values: number[] };
/** One place on the x-axis: a day, or the first day of a week. */
export type Slot = { date: Date; says: string; today?: boolean };

const W = 360, H = 176, LEFT = 26, RIGHT = W - 2, TOP = 8, BOTTOM = H - 32;

/** A few counts by day or week: a dot for each joined by lines, in the style of the graph on /profile. */
export function DayLines({ label, slots, lines }: { label: string; slots: Slot[]; lines: Line[] }) {
  const most = Math.max(4, ...lines.flatMap((l) => l.values));
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => most / s <= 5) ?? 200, max = Math.ceil((most + step / 4) / step) * step; // the top dot stays inside the frame
  const slot = (RIGHT - LEFT) / slots.length, x = (i: number) => LEFT + (i + .5) * slot, y = (n: number) => BOTTOM - ((BOTTOM - TOP) * n) / max;
  const every = Math.ceil(14 / slot), dated = (i: number) => (slots.length - 1 - i) % every === 0; // leaves out dates that would touch, but never the last
  const total = (l: Line) => l.values.reduce((a, b) => a + b, 0);
  const drawn = [...lines].sort((a, b) => total(a) - total(b)); // the lines meet at 0, so the one with the most goes on top
  return (
    <Tips className="daily-points">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((n) => <g key={n}>
          <line className="grid-line" x1={LEFT} x2={RIGHT} y1={y(n)} y2={y(n)} /><text x={LEFT - 6} y={y(n) + 4} textAnchor="end">{n}</text>
        </g>)}
        {slots.map((s, i) => <line key={+s.date} className="grid-line" x1={x(i)} x2={x(i)} y1={TOP} y2={BOTTOM} />)}
        <rect className="frame-line" x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
        {drawn.map((l) => <path key={l.name} className={l.color} d={l.values.map((n, i) => `${i ? "L" : "M"}${x(i)} ${y(n)}`).join("")} />)}
        {slots.map(({ date, says, today }, i) => (
          <g key={+date} className="one-day" tabIndex={0} role="img" aria-label={says} data-tip={says}>
            <rect className="hit" x={x(i) - slot / 2} y={TOP} width={slot} height={H - TOP} />
            {drawn.map((l) => <circle key={l.name} className={l.color} cx={x(i)} cy={y(l.values[i])} r={2.8} />)}
            {dated(i) && <text className={today ? "today" : undefined} x={x(i)} y={BOTTOM + 14} textAnchor="middle">{date.getDate()}</text>}
            {dated(i) && date.getMonth() !== slots[i - every]?.date.getMonth() && <text x={x(i)} y={BOTTOM + 28} textAnchor="middle">{date.toLocaleDateString("en-GB", { month: "short" })}</text>}
          </g>
        ))}
      </svg>
      <ul>{lines.map((l) => <li key={l.name}><i className={l.color} aria-hidden />{l.legend}</li>)}</ul>
    </Tips>
  );
}

/** "Thu 24 Dec (today)" */
export const dayName = (date: Date, today = false) => `${date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}${today ? " (today)" : ""}`;
