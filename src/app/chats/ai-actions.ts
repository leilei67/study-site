"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fileChat, importExport, matchAgain, NOT_ABOUT, places, removeAiChat, saveLink } from "@/lib/ai-chats";

const refresh = () => revalidatePath("/", "layout");
const placed = (key: string) => (key === NOT_ABOUT || places().some((p) => p.key === key) ? key : "");

export async function addLink(paper: string, _prev: string | null, form: FormData): Promise<string | null> {
  const text = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
  const problem = await saveLink(text("link", 500), text("title", 200), placed(paper || text("paper", 40)));
  if (!problem) refresh();
  return problem;
}

export async function fileUnder(id: number, form: FormData) {
  await fileChat(id, placed(String(form.get("paper") ?? "")));
  refresh();
}

export async function importChats(_prev: string | null, form: FormData): Promise<string | null> {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return "Choose the export file first.";
  try {
    const n = await importExport(file);
    refresh();
    return n ? null : "There were no chats in this file.";
  } catch (e) {
    return (e as Error).message;
  }
}

/** Takes a chat that is not about a unit, sheet or paper off the list. */
export async function hideChat(id: number) {
  await fileChat(id, NOT_ABOUT);
  refresh();
}

export async function lookAgain() {
  await matchAgain();
  refresh();
}

export async function forgetChat(id: number) {
  await removeAiChat(id);
  refresh();
  redirect("/chats");
}
