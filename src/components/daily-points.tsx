import type { DayPoints } from "@/lib/profile-stats";
import { dayName, DayLines } from "./day-lines";

const SUITS = [["spades", "♠", "uni", "c-spade"], ["clubs", "♣", "non-uni", "c-club"]] as const;

/** The ♠ and ♣ earned on each of the last days. */
export function DailyPoints({ days }: { days: DayPoints[] }) {
  return <DayLines label={`Spades and clubs earned on each of the last ${days.length} days`}
    slots={days.map((d, i) => {
      const today = i === days.length - 1;
      return { date: d.date, today, says: `${dayName(d.date, today)}\n${SUITS.map(([key, suit, name]) => `${d[key]}${suit} ${name}`).join("\n")}` };
    })}
    lines={SUITS.map(([key, suit, name, color]) => ({
      name, color, values: days.map((d) => d[key]), legend: `${suit} ${name}: ${days.filter((d) => d[key] > 0).length} of ${days.length} days`,
    }))} />;
}
