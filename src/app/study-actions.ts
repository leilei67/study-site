"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { saveDay, setTracking } from "@/lib/study-days";
import { totalHours, type Block } from "@/lib/study-time";

/** Saves the calendar of one day, and says how much it earned. `seen` is that of the day it was made from (lib/study-days.ts). */
export async function saveStudyDay(day: string, seen: number, blocks: Block[]): Promise<string> {
  const split = await saveDay((await requireUser()).id, day, seen, blocks);
  revalidatePath("/", "layout"); // hours are worth ♥, which the dashboard and the profile show
  return `Saved: ${totalHours(split)}♥ for this day.`;
}

export async function chooseTracking(form: FormData) {
  await setTracking((await requireUser()).id, form.get("tracking") === "on");
  revalidatePath("/", "layout");
}
