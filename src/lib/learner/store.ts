import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { getUser } from "../session";
import { emptyProfile, type Profile } from "./core";

const ABOUT = "First-year maths undergraduate, studying on their own.";

export async function getProfile(): Promise<Profile> {
  const user = await getUser();
  const db = await getDb();
  const [row] = await db.select().from(schema.learners).where(eq(schema.learners.userId, user.id));
  return row?.profile ?? emptyProfile(user.name, ABOUT);
}

/** Changes the profile in one step, so two replies that finish together cannot overwrite each other. */
export async function updateProfile<T extends Profile>(change: (p: Profile) => T): Promise<T> {
  const user = await getUser();
  const db = await getDb();
  const saved = await db.transaction(async (tx) => {
    const { learners } = schema;
    await tx.insert(learners).values({ userId: user.id, profile: emptyProfile(user.name, ABOUT) }).onConflictDoNothing();
    const [row] = await tx.select().from(learners).where(eq(learners.userId, user.id)).for("update");
    const profile = change(row.profile);
    await tx.update(learners).set({ profile }).where(eq(learners.userId, user.id));
    return profile;
  });
  void import("../context").then((m) => m.saveContext()); // loaded here because it needs getProfile from this file
  return saved;
}
