"use server";
import { revalidatePath } from "next/cache";
import { importFile } from "@/lib/learner/core";
import { updateProfile } from "@/lib/learner/store";

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);

export async function saveAbout(form: FormData) {
  await updateProfile((p) => ({ ...p, name: text(form, "name", 80), about: text(form, "about", 300), prefs: text(form, "prefs", 500) }));
  revalidatePath("/learner");
}

export async function closeGap(id: string) {
  await updateProfile((p) => ({ ...p, gaps: p.gaps.map((g) => (g.id === id ? { ...g, closed: new Date().toISOString() } : g)) }));
  revalidatePath("/learner");
}

export async function forget(kind: "gaps" | "approaches", id: string) {
  await updateProfile((p) => ({ ...p, [kind]: p[kind].filter((x) => x.id !== id) }));
  revalidatePath("/learner");
}

export async function importMemory(_prev: string | null, form: FormData): Promise<string | null> {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return "Choose a file first.";
  if (file.size > 5_000_000) return "This file is too large (at most 5 MB).";
  try {
    const json = await file.text();
    await updateProfile((p) => importFile(p, json));
  } catch (e) {
    return (e as Error).message;
  }
  revalidatePath("/learner");
  return null;
}
