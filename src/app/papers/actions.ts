"use server";
import { revalidatePath } from "next/cache";
import { saveScript } from "@/lib/paper-script";
import { writeReflection } from "@/lib/paper-reflection";
import { markingText, paperHref, paperId, papers, paperTotals, saveMarkingText, scriptPath, STUDY_DIR } from "@/lib/library";
import { canBlitz, writeBlitz } from "@/lib/paper-blitz";
import { withMark } from "@/lib/paper-marking";
import { parseMark } from "@/lib/paper-marks";
import { writeUpsolved } from "@/lib/paper-upsolved";
import { showInPapers } from "@/lib/papers-view";
import { requireUser } from "@/lib/session";

/** Saves what I got on a past paper, or removes it when the text is empty. The feedback stays. Returns what is wrong with the text, if anything. */
export async function saveMark(id: string, text: string): Promise<string | null> {
  await requireUser();
  const paper = papers(["PPQs"]).find((p) => paperId(p) === id);
  if (!paper) return "This paper is no longer in the folder";
  const mark = parseMark(text, paperTotals()[id] ?? null);
  if (mark && "error" in mark) return mark.error;
  saveMarkingText(paper, withMark(markingText(paper), mark));
  revalidatePath("/", "layout"); // a mark is worth ♠, which the dashboard and the profile show
  return null;
}

/** Saves what I got after upsolving, or removes it when the text is empty. The real mark stays. Returns what is wrong with the text, if anything. */
export async function saveUpsolved(id: string, text: string): Promise<string | null> {
  await requireUser();
  const paper = papers(["PPQs"]).find((p) => paperId(p) === id);
  if (!paper) return "This paper is no longer in the folder";
  const mark = parseMark(text, paperTotals()[id] ?? null);
  if (mark && "error" in mark) return mark.error;
  writeUpsolved(STUDY_DIR, paper, mark);
  revalidatePath("/", "layout"); // it is worth ♠ too
  return null;
}

/** Saves what I type over the upsolved mark of a paper with no real mark yet: it is the real mark. An empty text removes the upsolved mark, which is what the box shows. */
export async function saveFirstMark(id: string, text: string): Promise<string | null> {
  return text.trim() ? saveMark(id, text) : saveUpsolved(id, text);
}

/** Saves what I got in a blitz, or removes it when the text is empty. Its report and the real mark stay. Returns what is wrong with the text, if anything. */
export async function saveBlitz(id: string, text: string): Promise<string | null> {
  await requireUser();
  const paper = papers(["PPQs"]).find((p) => paperId(p) === id);
  if (!paper) return "This paper is no longer in the folder";
  if (!canBlitz(paper)) return "Only Haskell papers can be blitzed";
  const mark = parseMark(text, paperTotals()[id] ?? null);
  if (mark && "error" in mark) return mark.error;
  writeBlitz(STUDY_DIR, paper, mark);
  revalidatePath("/", "layout"); // it is worth ♠ too
  return null;
}

/** The same as saveFirstMark, for a paper that has only a blitz mark. */
export async function saveMarkAfterBlitz(id: string, text: string): Promise<string | null> {
  return text.trim() ? saveMark(id, text) : saveBlitz(id, text);
}

/** Shows or hides a type of paper or a course on /papers. Marks are not touched. */
export async function setShown(key: string, shown: boolean) {
  await requireUser();
  await showInPapers(String(key), shown === true);
}

export async function uploadScript(id: string, form: FormData) {
  await requireUser();
  const paper = papers(["PPQs"]).find(p => paperId(p) === id);
  if (!paper) return "This paper is no longer in the folder.";
  if (paper.files.some(f => f.role === "My answers")) return "A script is already saved. Refresh to see it.";
  const files = form.getAll("pages").filter((f): f is File => f instanceof File);
  const error = await saveScript(files, scriptPath(paper), Number(form.get("rotation")));
  if (!error) revalidatePath(paperHref(paper));
  return error;
}

export async function saveReflection(id: string, original: string, text: string) {
  await requireUser();
  const paper = papers(["PPQs"]).find(p => paperId(p) === id);
  if (!paper) return "This paper is no longer in the folder.";
  if (typeof original !== "string" || typeof text !== "string") return "Invalid reflection.";
  const error = writeReflection(STUDY_DIR, paper, original, text);
  if (!error) revalidatePath(paperHref(paper));
  return error;
}
