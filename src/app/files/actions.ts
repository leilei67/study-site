"use server";
import { execFile } from "node:child_process";
import { libraryFile, STUDY_DIR } from "@/lib/library";

/** Shows a file where it really is. */
export async function showInFinder(rel: string) {
  const file = libraryFile(rel);
  if (file) execFile("open", ["-R", file]);
}
export async function openStudyFolder() {
  execFile("open", [STUDY_DIR]);
}
