import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { requireUser } from "./session";
import { removeStored, saveImage } from "./storage";

const { pictures } = schema;

async function stored() {
  const user = await requireUser(), db = await getDb();
  const [row] = await db.select().from(pictures).where(eq(pictures.userId, user.id));
  return { user, db, file: row?.file ?? null };
}

/** The address of my profile picture. A new picture gets a new address, so browsers never show the old one. */
export async function pictureUrl(): Promise<string | null> {
  const { file } = await stored();
  return file && `/api/files/${file}`;
}

/** Replaces my profile picture, or removes it. The old file goes last, so a failed upload keeps the old picture. */
export async function setPicture(image: File | null) {
  const { user, db, file: old } = await stored();
  if (image) {
    const file = await saveImage("picture", image);
    await db.insert(pictures).values({ userId: user.id, file }).onConflictDoUpdate({ target: pictures.userId, set: { file } });
  } else await db.delete(pictures).where(eq(pictures.userId, user.id));
  if (old) await removeStored([old]);
}
