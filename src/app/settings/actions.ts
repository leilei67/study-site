"use server";
import { requireUser } from "@/lib/session";
import { askForUpdate, canUpdate } from "@/lib/updates";

/** Returns why it cannot, or null when the update is on its way. */
export async function startUpdate(): Promise<string | null> {
  await requireUser();
  if (!canUpdate) return "Close study-suite, start it with “Start study site.command”, and press Update again.";
  askForUpdate();
  return null;
}
