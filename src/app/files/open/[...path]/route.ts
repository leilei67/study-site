import { readFile } from "node:fs/promises";
import { after } from "next/server";
import { libraryFile } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { noteStudy } from "@/lib/study-days";
import { signOfFile } from "@/lib/study-signs";

/** A file of the study folder: a PDF, or notes as plain text. */
export async function GET(_req: Request, ctx: RouteContext<"/files/open/[...path]">) {
  const parts = (await ctx.params).path; // decoded already, unlike those of a page
  const file = libraryFile(parts.join("/"));
  const bytes = file && await readFile(file).catch(() => null);
  if (!bytes) return new Response("This file cannot be opened. It was moved, or this computer does not let the site read its folder.", { status: 404 });
  // The browser's own PDF viewer cannot tell the site when I scroll, but /files/read, the page around it, tells when I leave.
  // After the questions, coming back to the same paper later counts as having worked on it (study-time.ts).
  after(async () => noteStudy((await requireUser()).id, ...signOfFile(parts)));
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": file.endsWith(".pdf") ? "application/pdf" : "text/plain; charset=utf-8",
    "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-cache" } });
}
