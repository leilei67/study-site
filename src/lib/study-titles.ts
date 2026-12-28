import "server-only";
import { desc, eq, isNotNull, and } from "drizzle-orm";
import { allUnits } from "./content";
import { getDb, schema } from "./db";
import { fileTitles } from "./library";
import { sameSheet } from "./paper-marks";
import { placeOfPaper } from "./study-days";
import type { Title } from "./study-suggest";

/** Everything to predict a block's title from: what I studied lately, newest first, then units, sheets without a unit and past papers. */
export async function studyTitles(userId: number): Promise<Title[]> {
  const units = allUnits(), file = (kind: string) => ({ course, title }: { course: string; title: string }): Title => {
    const name = placeOfPaper({ course, title });
    return { place: name, name, course: "", kind };
  };
  const known: Title[] = [
    ...units.map((u) => ({
      place: u.code, course: u.course, kind: `${u.book} · ${u.code}`,
      name: units.some((v) => v !== u && v.chapterTitle === u.chapterTitle) ? u.title : u.chapterTitle, // a chapter's units need names of their own
    })),
    ...fileTitles("Problem sheets").filter((s) => !units.some((u) => u.course === s.course && sameSheet(u.chapterTitle, s.title))).map(file("Problem sheet")),
    ...fileTitles("PPQs").map(file("Past paper")),
  ];
  const days = await (await getDb()).select({ blocks: schema.studyDays.blocks }).from(schema.studyDays)
    .where(and(eq(schema.studyDays.userId, userId), isNotNull(schema.studyDays.blocks))).orderBy(desc(schema.studyDays.day)).limit(60);
  const lately = [...new Set(days.flatMap((d) => d.blocks!.flatMap((b) => Object.keys(b.places))))].filter(Boolean);
  const mine = lately.map((place) => known.find((t) => t.place === place) ?? { place, name: place, course: "", kind: "Used before" });
  return [...mine, ...known.filter((t) => !lately.includes(t.place))];
}
