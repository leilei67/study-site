"use server";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { revalidatePath } from "next/cache";
import { haskellStarter } from "@/lib/haskell-starter";
import { prepareWork, writeWork } from "@/lib/haskell-work";
import { paperHref, STUDY_DIR } from "@/lib/library";
import { requireUser } from "@/lib/session";

export async function openWorkFolder(title: string) {
  await requireUser();
  const paper = { course: "Haskell", title };
  const starter = haskellStarter(STUDY_DIR, paper);
  if (!starter) return "This paper is no longer available.";
  try {
    const folder = prepareWork(starter);
    await promisify(execFile)("open", [folder]);
    revalidatePath(paperHref(paper));
    return null;
  } catch {
    return "Could not open the working folder. Check the files in My work, in this paper's folder.";
  }
}

export async function saveHaskell(title: string, original: string, text: string) {
  await requireUser();
  const paper = { course: "Haskell", title };
  const starter = haskellStarter(STUDY_DIR, paper);
  if (!starter || typeof original !== "string" || typeof text !== "string") return "Invalid paper or code.";
  const error = writeWork(starter, original, text);
  if (!error) revalidatePath(paperHref(paper));
  return error;
}
