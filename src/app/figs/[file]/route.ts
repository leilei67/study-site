import { readFile } from "node:fs/promises";
import { ownFile } from "@/lib/own-units";

// Pictures of the units made on this Mac. Those of the app's own units are in public/figs, which Next.js looks at first.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const found = /\.(svg|png)$/.test(file) && ownFile(file);
  if (!found) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await readFile(found)), {
    headers: { "Content-Type": file.endsWith(".svg") ? "image/svg+xml" : "image/png", "Cache-Control": "private, no-cache" },
  });
}
