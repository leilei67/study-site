import { noteHtml } from "@/lib/notes";

/** The statement of one result, e.g. /notes/calculus/Thm%2020.2, for the pop-up on its links. */
export async function GET(_req: Request, ctx: RouteContext<"/notes/[course]/[card]">) {
  const { course, card } = await ctx.params;
  const html = noteHtml(course, decodeURIComponent(card));
  return html ? new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }) : new Response("This result is not in your notes.", { status: 404 });
}
