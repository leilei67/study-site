"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { openCard } from "@/lib/anki-connect";
import { noteCards } from "@/lib/notes";
import { addMessage, claimReply, deleteChats, reply, voteOn } from "@/lib/chats";

const refresh = () => revalidatePath("/", "layout");

export async function sendMessage(key: string, _prev: string | null, form: FormData): Promise<string | null> {
  const text = String(form.get("text") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 6000);
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const problem = await addMessage(key, text, files);
  if (problem) return problem;
  return retryReply(key);
}

export async function retryReply(key: string): Promise<null> {
  if (await claimReply(key)) after(() => reply(key));
  refresh();
  return null;
}

export async function rate(messageId: number, ok: boolean) {
  await voteOn(messageId, ok);
  refresh();
}

/** Opens the card of a result in Anki. */
export async function showInAnki(course: string, id: string): Promise<string | null> {
  const card = noteCards(course).find((c) => c.id === id);
  return card ? openCard(card) : "This result is no longer in your notes.";
}

export async function removeChat(key: string) {
  await deleteChats([key]);
  refresh();
}
