import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pdfPath } from "@/lib/content";

export async function GET(req: Request, ctx: RouteContext<"/pdf/[code]/file">) {
  const code = (await ctx.params).code;
  const p = pdfPath(code);
  if (!p) return new Response("Not found", { status: 404 });
  const file = await readFile(p);
  // Handouts change: the browser asks every time, and downloads again only when the file is different.
  const etag = `"${createHash("sha256").update(file).digest("hex").slice(0, 32)}"`;
  const cache = { "Cache-Control": "private, no-cache", ETag: etag };
  // A compressed response may carry a weak tag (W/"…").
  if (req.headers.get("if-none-match")?.includes(etag)) return new Response(null, { status: 304, headers: cache });
  return new Response(new Uint8Array(file), {
    headers: { ...cache, "Content-Type": "application/pdf", "Content-Disposition": "inline" },
  });
}
