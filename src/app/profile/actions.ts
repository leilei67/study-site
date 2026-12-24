"use server";
import { revalidatePath } from "next/cache";
import { updateProfile } from "@/lib/learner/store";
import { setPicture } from "@/lib/picture";

const line = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
const refresh = () => revalidatePath("/", "layout"); // the name and picture are at the top of every page

export async function savePicture(_prev: string | null, form: FormData): Promise<string | null> {
  const image = form.get("picture");
  if (!(image instanceof File) || !image.size) return "Choose a picture first.";
  try {
    await setPicture(image);
  } catch (e) {
    return (e as Error).message;
  }
  refresh();
  return null;
}

export async function removePicture() {
  await setPicture(null);
  refresh();
}

export async function saveProfile(form: FormData) {
  await updateProfile((p) => ({ ...p, name: line(form, "name", 80), about: line(form, "about", 300) }));
  refresh();
}
