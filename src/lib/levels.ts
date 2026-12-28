import ranks from "./ranks.json" with { type: "json" };
import type { UnitProgress } from "./work";

type Tracked = { code: string; track?: string };

// OTIS syllabus §6.2. Track bonuses apply to the whole unit, never a problem's D rating. In tenths, so sums stay exact.
export function trackTenths(unit: Tracked) {
  const track = unit.track ?? unit.code[0];
  return track === "D" ? 13 : track === "Z" ? 15 : 10;
}

export function weightedClubs(units: { clubs: number; unit: Tracked }[]) {
  return Math.floor(units.reduce((sum, { clubs, unit }) => sum + clubs * trackTenths(unit), 0) / 10);
}

export function meter(value: number) {
  const total = Math.max(0, Math.round(value * 100) / 100);
  const level = Math.floor(Math.sqrt(total));
  const next = (level + 1) ** 2;
  return { total, level, next, fraction: (total - level ** 2) / (next - level ** 2) };
}

export function levelInfo(clubs: number, hearts: number, spades: number, diamonds: number) {
  const meters = [
    { name: "Dexterity", symbol: "♣", icon: "♣️", kind: "club", ...meter(clubs) },
    { name: "Wisdom", symbol: "♥", icon: "🕰️", kind: "heart", ...meter(hearts) },
    { name: "Strength", symbol: "♠", icon: "♠️", kind: "spade", ...meter(spades) },
    { name: "Charisma", symbol: "♦", icon: "㊙️", kind: "diam", ...meter(diamonds) },
  ];
  const level = meters.reduce((sum, m) => sum + m.level, 0);
  return { level, rank: rankAt(level), meters };
}

/** My own title, shown with my name in place of my level's rank. The tier is its colour, t0 to t9 in app/profile/profile.css. */
export const MY_RANK = { title: "Cauchy Whisperer", tier: 4 };

export const rankAt = (level: number) => ranks[Math.min(level, ranks.length - 1)];

/** The level that work on these units, the ♠ from past papers and the hours of study outside units add up to. */
export function levelOf(units: Pick<UnitProgress, "unit" | "clubs" | "hours" | "status">[], paperSpades = 0, otherHours = 0) {
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  return levelInfo(
    weightedClubs(units.filter((u) => u.unit.mode !== "uni")),
    sum(units.map((u) => u.hours)) + otherHours,
    sum(units.filter((u) => u.unit.mode === "uni").map((u) => u.clubs)) + paperSpades,
    units.filter((u) => u.status === "done" || u.status === "stretch").length,
  );
}
