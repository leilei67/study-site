"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { getDb, schema } from "@/lib/db";
import { findProblem } from "@/lib/content";
import { rememberResult } from "@/lib/chats";

export async function markSolved(code: string, solved: boolean) {
  const user = await requireUser();
  const found = findProblem(code);
  if (!found) return;
  const db = await getDb();
  const { marks } = schema;
  if (solved) await db.insert(marks).values({ userId: user.id, problem: code }).onConflictDoNothing();
  else await db.delete(marks).where(and(eq(marks.userId, user.id), eq(marks.problem, code)));
  await rememberResult(code, solved ? "solved" : null);
  const unit = `/unit/${found.unit.code}`;
  for (const path of [unit, `${unit}/submit`, `/arch/${code}`, "/"]) revalidatePath(path);
}
