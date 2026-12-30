import "server-only";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "./db";
import { blitzedPapers, markedPapers, upsolvedPapers } from "./library";

const day = (d: Date) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

/** Things I did per day (hints and solutions opened, tutor messages, submissions, review-bank adds, past papers marked, upsolved or blitzed). */
export async function activityFor(userId: number): Promise<Map<string, number>> {
  const db = await getDb();
  const [marks, hints, sols, psets, review, chats] = await Promise.all([
    db.select({ at: schema.marks.at }).from(schema.marks).where(eq(schema.marks.userId, userId)),
    db.select({ at: schema.hintViews.at }).from(schema.hintViews).where(eq(schema.hintViews.userId, userId)),
    db.select({ at: schema.solutionViews.at }).from(schema.solutionViews).where(eq(schema.solutionViews.userId, userId)),
    db.select({ at: schema.psets.createdAt }).from(schema.psets).where(eq(schema.psets.userId, userId)),
    db.select({ at: schema.reviewItems.addedAt }).from(schema.reviewItems).where(eq(schema.reviewItems.userId, userId)),
    db.select({ id: schema.chats.id }).from(schema.chats).where(eq(schema.chats.userId, userId)),
  ]);
  const msgs = chats.length
    ? await db.select({ at: schema.chatMessages.createdAt, role: schema.chatMessages.role }).from(schema.chatMessages)
        .where(inArray(schema.chatMessages.chatId, chats.map((c) => c.id)))
    : [];
  const counts = new Map<string, number>();
  const add = (d: Date, w = 1) => counts.set(day(d), (counts.get(day(d)) ?? 0) + w);
  marks.forEach((r) => add(r.at));
  hints.forEach((r) => add(r.at));
  sols.forEach((r) => add(r.at));
  review.forEach((r) => add(r.at));
  psets.forEach((r) => add(r.at, 3));
  [...markedPapers(), ...upsolvedPapers(), ...blitzedPapers()].forEach((p) => add(p.at, 3));
  msgs.filter((m) => m.role === "user").forEach((m) => add(m.at));
  return counts;
}

export { day as dayKey };
