import { readStored } from "@/lib/storage";

export async function GET(_req: Request, ctx: RouteContext<"/api/files/[...path]">) {
  const file = await readStored((await ctx.params).path.join("/"));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: { "Content-Type": file.type, "Content-Disposition": "inline", "Cache-Control": "private, max-age=86400" },
  });
}
