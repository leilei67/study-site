import { readFile } from "node:fs/promises";
import { libraryFile } from "@/lib/library";

/** A file of the study folder: a PDF, or notes as plain text. */
export async function GET(_req: Request, ctx: RouteContext<"/files/open/[...path]">) {
  const file = libraryFile((await ctx.params).path.map(decodeURIComponent).join("/"));
  const bytes = file && await readFile(file).catch(() => null);
  if (!bytes) return new Response("This file cannot be opened. It was moved, or this computer does not let the site read its folder.", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": file.endsWith(".pdf") ? "application/pdf" : "text/plain; charset=utf-8",
    "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-cache" } });
}
