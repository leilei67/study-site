"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { connect, getPapers, getSheet } from "@/lib/sheets-site";

/** Adds or updates the sheets in `code`, or gets the past papers when the form has `papers` (a course, or "all"), and signs the app in first when the form came from a link with a pass. Returns what went wrong. */
export async function getSheets(_: string | null, form: FormData): Promise<string | null> {
  await requireUser();
  const codes = form.getAll("code").map(String), pass = String(form.get("pass") ?? ""), wrong: string[] = [];
  try {
    if (pass) await connect(pass);
  } catch (e) {
    return (e as Error).message;
  }
  for (const code of codes) await getSheet(code).catch((e: Error) => wrong.push(e.message));
  const papers = form.get("papers");
  if (papers) await getPapers(papers === "all" ? undefined : String(papers)).catch((e: Error) => wrong.push(e.message));
  revalidatePath("/get");
  if (wrong.length) return [...new Set(wrong)].join(" ");
  const next = form.get("next");
  if (next === "unit") redirect(`/unit/${codes[0]}`);
  if (next === "papers") redirect("/papers");
  if (next === "list") redirect("/get");
  return null;
}
