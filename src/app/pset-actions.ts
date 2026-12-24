"use server";
import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getUnit } from "@/lib/content";
import { removeStored, saveImage } from "@/lib/storage";
import { rememberResult } from "@/lib/chats";
import type { Result } from "@/lib/learner/core";
import { claimable, progressFor, RESULTS, SOLVED } from "@/lib/progress";

const VALID = new Set(RESULTS.map(([k]) => k));

export async function submitPset(unitCode: string, _prev: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  const unit = getUnit(unitCode);
  if (!unit) return "Unknown unit.";
  const progress = (await progressFor(user)).byUnit.get(unit.code)!;
  const results: Record<string, string> = {};
  for (const p of unit.problems) {
    if (progress.credited.has(p.code)) continue;
    const r = String(form.get(`r_${p.code}`) ?? "");
    if (VALID.has(r as never)) results[p.code] = r;
  }
  if (!Object.keys(results).length) return "Mark at least one problem you worked on.";
  const hours = Math.max(0, Math.min(100, Number(form.get("hours") ?? 0) || 0));
  const files = form.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  const code: Record<string, { src?: string; link?: string }> = {};
  for (const c of Object.keys(results)) {
    const src = String(form.get(`c_${c}`) ?? "").replace(/\r\n/g, "\n").trimEnd();
    const link = String(form.get(`l_${c}`) ?? "").trim();
    if (src.length > 20000) return `The code for ${c} is too long (at most 20000 characters).`;
    if (link && !/^https:\/\/[^\s"<>]{1,500}$/.test(link)) return `The link for ${c} must be a https:// address.`;
    if (src || link) code[c] = { ...(src ? { src } : {}), ...(link ? { link } : {}) };
  }
  if (files.length > 12) return "At most 12 photos.";
  let images: string[];
  try {
    images = await Promise.all(files.map((f) => saveImage(`pset/${user.id}`, f)));
  } catch (e) {
    return (e as Error).message;
  }
  const clubs = claimable(unit, results, progress.credited);
  const db = await getDb();
  const [row] = await db.insert(schema.psets).values({
    userId: user.id, unit: unit.code, hours, clubs, results, images, code, note: String(form.get("note") ?? "").slice(0, 4000),
  }).returning();
  const unchecked = Object.keys(results).filter((code) => !SOLVED.has(results[code]));
  if (unchecked.length) await db.delete(schema.marks).where(and(eq(schema.marks.userId, user.id), inArray(schema.marks.problem, unchecked)));
  // Problems not solved go to the review bank (Anki deck for this chapter).
  for (const [code, r] of Object.entries(results)) {
    await rememberResult(code, r as Result);
    if (r === "stuck") await db.insert(schema.reviewItems).values({ userId: user.id, problem: code, unit: unit.code, source: "pset" }).onConflictDoNothing();
  }
  revalidatePath("/");
  revalidatePath(`/unit/${unit.code}`);
  redirect(`/pset/${row.id}`);
}

export async function deletePset(id: number) {
  const user = await requireUser();
  const db = await getDb();
  const [gone] = await db.delete(schema.psets).where(and(eq(schema.psets.id, id), eq(schema.psets.userId, user.id))).returning();
  if (gone) {
    await removeStored(gone.images);
    for (const code of Object.keys(gone.results)) await rememberResult(code, null);
  }
  revalidatePath("/");
  redirect("/past");
}
