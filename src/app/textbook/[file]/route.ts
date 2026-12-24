import { Readable } from "node:stream";
import { open } from "node:fs/promises";
import path from "node:path";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const pdf = file === "book.pdf";
  if (!pdf && !/^[234]\.\d{1,2}\.png$/.test(file)) return new Response(null, { status: 404 });
  const handle = await open(path.join(process.cwd(), ".data", "lozanovski", file)).catch(() => null);
  if (!handle) return new Response(null, { status: 404 });
  const { size } = await handle.stat();
  return new Response(Readable.toWeb(handle.createReadStream()) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "image/png",
      "Content-Length": String(size),
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
