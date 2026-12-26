import { chatContext, projectPrompt } from "@/lib/context";

/** What ChatGPT or Claude needs to know to help with one unit, or with one of its questions (?question=).
 *  With ?files=1 it is a short message with file paths, for a chat that can open files on this computer; the id can then be a sheet's key too. */
export async function GET(req: Request, ctx: RouteContext<"/api/context/[id]">) {
  const { id } = await ctx.params, query = new URL(req.url).searchParams, question = query.get("question") ?? undefined;
  const text = await (query.has("files") ? projectPrompt : chatContext)(id, question);
  return text ? new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 });
}
