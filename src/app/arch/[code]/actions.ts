"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { findProblem } from "@/lib/content";

export async function addToAnkiDeck(code: string) {
  const user = await requireUser();
  const found = findProblem(code);
  if (!found) return;
  const db = await getDb();
  await db.insert(schema.reviewItems).values({ userId: user.id, problem: code, unit: found.unit.code, source: "button" }).onConflictDoNothing();
  revalidatePath(`/arch/${code}`);
}

export async function removeFromReview(code: string) {
  const user = await requireUser();
  const db = await getDb();
  await db.delete(schema.reviewItems).where(and(eq(schema.reviewItems.userId, user.id), eq(schema.reviewItems.problem, code)));
  revalidatePath(`/arch/${code}`);
}

/** Stars a problem for /profile/problems, or takes the star off. */
export async function setFavourite(code: string, on: boolean) {
  const user = await requireUser();
  if (!findProblem(code)) return;
  const db = await getDb(), { favourites } = schema;
  if (on) await db.insert(favourites).values({ userId: user.id, problem: code }).onConflictDoNothing();
  else await db.delete(favourites).where(and(eq(favourites.userId, user.id), eq(favourites.problem, code)));
  revalidatePath(`/arch/${code}`);
  revalidatePath("/profile/problems");
}

export async function recordSolutionView(code: string) {
  const user = await requireUser();
  if (!findProblem(code)) return;
  const db = await getDb();
  await db.insert(schema.solutionViews).values({ userId: user.id, problem: code }).onConflictDoNothing();
}
