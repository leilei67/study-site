import "server-only";
import { cache } from "react";
import { and, between, desc, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { getUnit } from "./content";
import { getDb, schema } from "./db";
import { fullName } from "./paper-marking";
import { dayOf, dayRange, EVERY, guessAfter, guessBlocks, LEFT, quarterEnd, splitBlocks, studyWork, type Block, type Ping, type Sign, type Split } from "./study-time";

const mine = (userId: number) => eq(schema.studyDays.userId, userId);
const past = (userId: number) => and(mine(userId), lt(schema.studyDays.day, dayOf(new Date())));

/** Whether to follow my study time: yes, until I switch it off on /settings. */
export const tracksStudy = cache(async (userId: number) => {
  const [row] = await (await getDb()).select().from(schema.studyTracking).where(eq(schema.studyTracking.userId, userId));
  return row?.enabled ?? true;
});

export async function setTracking(userId: number, enabled: boolean) {
  await (await getDb()).insert(schema.studyTracking).values({ userId, enabled }).onConflictDoUpdate({ target: schema.studyTracking.userId, set: { enabled } });
}

let last: { minute: number; place: string; sign?: Sign } = { minute: 0, place: "" }; // the latest sign, so that most calls end here

/** Notes that I am studying now, or that I left. One short append to today's row, at most every EVERY minutes while I stay on the same thing. */
export async function noteStudy(userId: number, place: string, sign?: Sign) {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute - last.minute < EVERY && place === last.place && (sign === last.sign || (!sign && last.sign !== LEFT))) return;
  last = { minute, place, sign };
  if (!(await tracksStudy(userId))) return;
  const pings: Ping[] = [sign ? [minute, place, sign] : [minute, place]];
  await (await getDb()).insert(schema.studyDays).values({ userId, day: dayOf(new Date()), pings })
    .onConflictDoUpdate({ target: [schema.studyDays.userId, schema.studyDays.day], set: { pings: sql`${schema.studyDays.pings} || excluded.pings` } });
}

/** A day's blocks: the `kept` ones I saved, and the `guessed` ones I have not. A day I saved before it was over can have both. */
function calendar(row: Omit<typeof schema.studyDays.$inferSelect, "userId">) {
  const kept = row.split ? row.blocks?.filter((b) => !("on" in b) || b.on) ?? guessBlocks(row.pings) : []; // blocks could once be saved switched off
  const guessed = row.split ? guessAfter(kept, row.pings, row.seen ?? Infinity) : guessBlocks(row.pings);
  return { day: row.day, saved: row.split !== null && !guessed.length, kept, guessed, blocks: [...kept, ...guessed], seen: row.pings.at(-1)?.[0] ?? 0 };
}
export type CalendarDay = ReturnType<typeof calendar>;

/** Whether the site noticed something after I saved the day. */
const wentOn = sql<boolean>`${schema.studyDays.seen} < (${schema.studyDays.pings}->-1->>0)::int`;

/** Earlier days when I seem to have studied and that I have not confirmed yet, or not to the end, newest first. */
export async function daysToConfirm(userId: number): Promise<CalendarDay[]> {
  const rows = await (await getDb()).select().from(schema.studyDays).where(and(past(userId), or(isNull(schema.studyDays.split), wentOn)))
    .orderBy(desc(schema.studyDays.day)).limit(14);
  return rows.map(calendar).filter((d) => d.guessed.length > 0);
}

/** The days from `first` to `last` with any activity or saved blocks, today included. */
export async function daysBetween(userId: number, first: string, last: string): Promise<Map<string, CalendarDay>> {
  const rows = await (await getDb()).select().from(schema.studyDays).where(and(mine(userId), between(schema.studyDays.day, first, last)));
  return new Map(rows.map((row) => [row.day, calendar(row)]));
}

/**
 * Saves when I say I studied today or on an earlier day, in place of any I said before, even if the site noticed nothing that day.
 * `seen` is the `seen` of the day the blocks were made from, so that what I do after that is still noticed. Returns the hours that count.
 */
export async function saveDay(userId: number, day: string, seen: number, blocks: Block[]): Promise<Split> {
  const now = new Date();
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day > dayOf(now)) throw new Error("A day to come cannot be saved.");
  if (!Number.isInteger(seen)) throw new Error("Open the calendar again before you save.");
  const [open, end] = dayRange(day), close = Math.min(end, quarterEnd(+now / 60_000)), whole = (x: number) => Number.isInteger(x) && x >= open && x <= close;
  if (blocks.length > 200 || !blocks.every((b) => whole(b.from) && whole(b.to) && b.from < b.to && Object.entries(b.places).every(([place, n]) => n > 0 && place.length <= 200)))
    throw new Error("These times are not inside the day so far.");
  const split = splitBlocks(blocks, (place) => getUnit(place) !== null);
  await (await getDb()).insert(schema.studyDays).values({ userId, day, pings: [], split, blocks, seen })
    .onConflictDoUpdate({ target: [schema.studyDays.userId, schema.studyDays.day], set: { split, blocks, seen } });
  return split;
}

/** Every confirmed hour, in the shape of recorded work. */
export async function confirmedStudy(userId: number) {
  return studyWork(await (await getDb()).select({ day: schema.studyDays.day, split: schema.studyDays.split }).from(schema.studyDays)
    .where(and(mine(userId), isNotNull(schema.studyDays.split))));
}

/** What a sheet or past paper without a unit is called in a block's `places`. */
export const placeOfPaper = (p: { course: string; title: string }) => `${p.course} ${fullName(p.title)}`;

export type Spent = { hours: number; guess: number }; // `guess` is how much of it I have not checked yet

/** The time spent on each unit, sheet and past paper, by its name in `places`: on the calendar, and typed in when recording work. */
export const timeSpent = cache(async (userId: number): Promise<Map<string, Spent>> => {
  const db = await getDb(), { studyDays: d, psets } = schema, spent = new Map<string, Spent>();
  const add = (place: string, hours: number, guess = 0) => { const s = spent.get(place); spent.set(place, { hours: (s?.hours ?? 0) + hours, guess: (s?.guess ?? 0) + guess }); };
  const [days, typed] = await Promise.all([
    db.select({ day: d.day, split: d.split, blocks: d.blocks, seen: d.seen, pings: sql<Ping[]>`CASE WHEN ${d.blocks} IS NULL OR ${wentOn} THEN ${d.pings} ELSE '[]'::jsonb END` }).from(d).where(mine(userId)),
    db.select({ unit: psets.unit, hours: psets.hours }).from(psets).where(eq(psets.userId, userId)),
  ]);
  for (const { kept, guessed } of days.map(calendar)) {
    for (const [place, hours] of Object.entries(splitBlocks(kept, () => true))) add(place, hours);
    for (const [place, hours] of Object.entries(splitBlocks(guessed, () => true))) add(place, hours, hours);
  }
  for (const { unit, hours } of typed) if (hours > 0) add(unit, hours);
  return spent;
});

/** The same without the time I have not checked yet: past papers show no guesses. */
export async function checkedTime(userId: number): Promise<Map<string, Spent>> {
  return new Map([...await timeSpent(userId)].map(([place, s]) => [place, { hours: s.hours - s.guess, guess: 0 }] as const).filter(([, s]) => s.hours >= 1 / 60));
}
