import Link from "next/link";
import { rankAt } from "@/lib/levels";
import type { MarkedPaper } from "@/lib/library";
import { fullName } from "@/lib/paper-marking";
import type { Solve, Standing } from "@/lib/profile-stats";
import { Tips } from "./tips";

const DAY = 86_400_000, W = 640;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const cfDate = (d: Date) => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** Codeforces has ten rank colours, from newbie grey to legendary red. Each covers ten levels here. */
export const tier = (level: number) => Math.min(9, Math.floor(level / 10));

// Which days get a line and a date: the first of these that leaves few enough.
const EVERY: ((d: Date) => boolean)[] = [
  () => true, (d) => d.getDate() % 2 === 1, (d) => [1, 8, 16, 24].includes(d.getDate()), (d) => [1, 16].includes(d.getDate()),
  (d) => d.getDate() === 1, (d) => d.getDate() === 1 && d.getMonth() % 3 === 0, (d) => d.getDate() === 1 && d.getMonth() === 0,
];
function dateTicks(from: number, to: number): Date[] {
  const days: Date[] = [];
  for (const d = new Date(from); +d <= to; d.setDate(d.getDate() + 1)) { const start = new Date(d); start.setHours(0, 0, 0, 0); if (+start >= from) days.push(start); }
  return EVERY.map((keep) => days.filter(keep)).find((list) => list.length <= 7) ?? [];
}

/** Where the graph changes colour: the points that take one suit to level 0, 5, 10, 15, … (a suit's level is the square root of its points). */
const bandStart = (band: number) => (5 * band) ** 2;

/** All the ♣ and ♠ I have earned over time, drawn like Codeforces' rating graph: colour bands, a gold line and a red ring on the highest point, which is the newest because points only go up.
 *  It is off /profile for now, so nothing uses it. */
export function PointsGraph({ history, solves, papers, upsolved, blitzed }: { history: Standing[]; solves: Solve[]; papers: MarkedPaper[]; upsolved: MarkedPaper[]; blitzed: MarkedPaper[] }) {
  if (!history.length) return <p className="notice">Your graph starts with your first solved problem or marked past paper.</p>;
  const H = 250, left = 36, right = W - 14, top = 6, bottom = H - 24;
  const total = (h?: Standing) => (h ? h.clubs + h.spades : 0), last = total(history[history.length - 1]);
  const from = +history[0].at - DAY, to = +history[history.length - 1].at; // no points the day before
  const next = Math.floor(Math.sqrt(last) / 5) + 1, max = Math.max(115, 1.4 * bandStart(next)); // room for some of the next colour, and never fewer than three
  const bands = Array.from({ length: next + 2 }, (_, i) => ({ start: bandStart(i), end: Math.min(max, bandStart(i + 1)) })).filter((b) => b.start < max);
  const x = (t: number) => left + ((right - left) * (t - from)) / (to - from), y = (points: number) => bottom - ((bottom - top) * points) / max;
  const about = (h: Standing, i: number) => {
    const that = (x: { at: Date }) => x.at.toDateString() === h.at.toDateString();
    const name = (p: MarkedPaper) => `${p.course} ${fullName(p.title)}`;
    const did = [...solves.filter(that).map((s) => `Solved ${s.title}`), ...papers.filter(that).map((p) => `Marked ${name(p)}`), ...upsolved.filter(that).map((p) => `Upsolved ${name(p)}`), ...blitzed.filter(that).map((p) => `Blitzed ${name(p)}`)];
    const work = did.length ? `${did[0]}${did.length > 1 ? ` and ${did.length - 1} more` : ""}` : "Recorded work";
    return `= ${total(h)} (+${total(h) - total(history[i - 1])}): ${h.clubs}♣ ${h.spades}♠\nLevel ${h.level}, ${rankAt(h.level)}\n${work}\n${cfDate(h.at)}`;
  };
  return (
    <Tips className="points-graph">
      <div className="scroll">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Clubs and spades earned over time, now ${last}`}>
          {bands.map(({ start, end }, i) => <rect key={start} className={`band t${Math.min(9, i)}`} x={left} width={right - left} y={y(end)} height={y(start) - y(end)} />)}
          {bands.slice(1).map(({ start, end }) => <g key={start}>
            <line className="grid-line" x1={left} x2={right} y1={y(start)} y2={y(start)} />{y(start) - y(end) > 12 && <text x={left - 6} y={y(start) + 4} textAnchor="end">{start}</text>}
          </g>)}
          {dateTicks(from, to).map((d) => <g key={+d}>
            <line className="grid-line" x1={x(+d)} x2={x(+d)} y1={top} y2={bottom} />
            <text x={Math.max(38, Math.min(W - 38, x(+d)))} y={H - 7} textAnchor="middle">{cfDate(d)}</text>
          </g>)}
          <rect className="frame-line" x={left} y={top} width={right - left} height={bottom - top} />
          <path className="line" d={`M${left} ${y(0)}${history.map((h) => `L${x(+h.at)} ${y(total(h))}`).join("")}`} />
          {history.map((h, i) => (
            <g key={+h.at} className={`point${i === history.length - 1 ? " newest" : ""}`} tabIndex={0} role="img" aria-label={about(h, i)} data-tip={about(h, i)}>
              <circle className="hit" cx={x(+h.at)} cy={y(total(h))} r={12} /><circle cx={x(+h.at)} cy={y(total(h))} r={3.2} />
            </g>
          ))}
        </svg>
        <span className="graph-legend"><i aria-hidden />♣ + ♠ earned</span>
      </div>
    </Tips>
  );
}

/** Problems solved at each difficulty, drawn like the "Problem Ratings" chart. A bar opens the problems at that difficulty. */
export function ProblemRatings({ counts }: { counts: number[] }) {
  const H = 256, left = 34, right = W - 4, top = 30, bottom = H - 28, most = Math.max(1, ...counts);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => most / s <= 7) ?? 1000, max = Math.ceil(most / step) * step;
  const slot = (right - left) / counts.length, y = (n: number) => bottom - ((bottom - top) * n) / max;
  return (
    <Tips className="ratings-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Problems solved at each difficulty">
        <rect className="bar-mark t0" x={W / 2 - 64} y={5} width={34} height={11} /><text x={W / 2 - 25} y={15}>Problems Solved</text>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((n) => <g key={n}>
          <line className="grid-line" x1={left - 7} x2={right} y1={y(n)} y2={y(n)} /><text x={left - 11} y={y(n) + 4} textAnchor="end">{n}</text>
        </g>)}
        {Array.from({ length: counts.length + 1 }, (_, i) => left + i * slot).map((at) => <line key={at} className="grid-line" x1={at} x2={at} y1={top} y2={bottom + 7} />)}
        {counts.map((n, i) => {
          const at = left + (i + .14) * slot, end = left + (i + .86) * slot, says = `D${i + 1}\nProblems Solved: ${n}`;
          return (
            <Link key={i} href={`/arch?q=D${i + 1}`} data-tip={says} aria-label={`${n} solved at difficulty ${i + 1}. Show these problems`}>
              <rect className="hit" x={left + i * slot} y={top} width={slot} height={H - top} />
              {n > 0 && <path className={`bar-mark t${i}`} d={`M${at} ${bottom}V${y(n)}H${end}V${bottom}`} />}
              <text x={(at + end) / 2} y={H - 6} textAnchor="middle">D{i + 1}</text>
            </Link>
          );
        })}
      </svg>
    </Tips>
  );
}

export type BookCount = { title: string; slot: number; solved: number; total: number };

/** A piece of the ring between two fractions of a turn, clockwise from the top. */
function sector(from: number, to: number): string {
  const at = (turn: number, r: number) => `${100 + r * Math.sin(2 * Math.PI * turn)} ${100 - r * Math.cos(2 * Math.PI * turn)}`;
  if (to - from > .999) return `${sector(0, .5)}${sector(.5, 1)}`; // an arc cannot end where it starts
  const large = to - from > .5 ? 1 : 0;
  return `M${at(from, 98)}A98 98 0 ${large} 1 ${at(to, 98)}L${at(to, 49)}A49 49 0 ${large} 0 ${at(from, 49)}Z`;
}

/** Codeforces' "Tags Solved", by book. A book keeps its colour (`slot`) however the counts change. */
export function BooksSolved({ books }: { books: BookCount[] }) {
  const all = books.reduce((n, b) => n + b.solved, 0), shown = books.filter((b) => b.solved);
  return (
    <Tips className="books-solved">
      <svg viewBox="0 0 200 200" role="group" aria-label="Problems solved in each book">
        {!all && <path className="slice whole" d={sector(0, 1)} />}
        {shown.map((b, i) => {
          const before = shown.slice(0, i).reduce((n, s) => n + s.solved, 0) / all, whole = b.solved === all;
          return (
            <Link key={b.title} href={`/arch?q=${encodeURIComponent(b.title)}`} data-tip={`${b.title}: ${b.solved}`} aria-label={`${b.title}: ${b.solved} solved. Show its problems`}>
              <path className={`slice s${b.slot}${whole ? " whole" : ""}`} d={sector(before, before + b.solved / all)} />
            </Link>
          );
        })}
      </svg>
      <ul>{books.map((b) => <li key={b.title}><i className={`s${b.slot}`} aria-hidden />{b.title} : {b.solved} <span className="notice">of {b.total}</span></li>)}</ul>
    </Tips>
  );
}
