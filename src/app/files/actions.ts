"use server";
import { libraryFile, STUDY_DIR } from "@/lib/library";
import { showInFileManager } from "@/lib/platform";

/** Shows a file where it really is. */
export async function showInFinder(rel: string) {
  const file = libraryFile(rel);
  if (file) showInFileManager(file, true);
}
export async function openStudyFolder() {
  showInFileManager(STUDY_DIR);
}
