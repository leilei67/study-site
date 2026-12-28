"use server";
import { revalidatePath } from "next/cache";
import { missing, savePaper } from "@/lib/install-papers";
import { fileTitles, STUDY_DIR } from "@/lib/library";
import { goodNames, KINDS } from "@/lib/own-papers";
import { requireUser } from "@/lib/session";

/** Puts one PDF of mine in the library as the questions or the solutions of a past paper. Nothing leaves this Mac. Returns what is wrong, if anything. */
export async function addPaper(form: FormData): Promise<string | null> {
  await requireUser();
  const text = (name: string) => String(form.get(name) ?? "").trim().replace(/\s+/g, " ");
  const file = form.get("file"), title = text("title"), kind = KINDS.find((k) => k === form.get("kind")), typed = text("course");
  const course = fileTitles("PPQs").find((p) => p.course.toLowerCase() === typed.toLowerCase())?.course ?? typed;
  if (!(file instanceof File) || !file.size || !kind) return "Choose a PDF.";
  if (!goodNames(course, title)) return "Use only letters without accents, numbers, spaces and . , & ' - ( ) in names.";
  const paper = { course, name: `${title} - ${kind}.pdf`, size: file.size, total: null };
  if (!missing(STUDY_DIR, [paper]).length) return `You already have the ${kind.toLowerCase()} of a paper with this name. Nothing was replaced.`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (Buffer.from(bytes.subarray(0, 5)).toString() !== "%PDF-") return "This is not a PDF.";
  try { savePaper(STUDY_DIR, paper, bytes); } catch (e) { console.error(`${course}/${paper.name}:`, e); return "Could not save it. Is the library folder writable?"; }
  revalidatePath("/papers");
  return null;
}
