import { readFile } from "node:fs/promises";
import { notesPdf } from "@/lib/notes";

/** The lecture-notes PDF of a course; links add #page=36. */
export async function GET(_req: Request, ctx: RouteContext<"/notes/[course]">) {
  const file = notesPdf((await ctx.params).course);
  if (!file) return new Response("The PDF of these lecture notes was not found in Anki's media folder.", { status: 404 });
  return new Response(new Uint8Array(await readFile(file)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline", "Cache-Control": "private, max-age=3600" },
  });
}
