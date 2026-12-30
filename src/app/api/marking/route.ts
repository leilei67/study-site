import { paperId, papers } from "@/lib/library";
import { markingMessage } from "@/lib/marking-message";
import { findPapers } from "@/lib/paper-find";

/** The marking prompt for the past paper named in ?paper=, for skills/mark-paper. A name that does not settle on one paper gets the list to choose from. */
export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams.get("paper") ?? "", all = papers(["PPQs"]), found = findPapers(asked, all);
  const reply = (text: string, status = 200) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  if (found.length === 1) return reply(markingMessage(found[0]));
  return found.length ? reply(`Several papers match “${asked}”:\n${found.map(paperId).join("\n")}\n`, 409)
    : reply(`No paper matches “${asked}”. These are in the library:\n${all.map(paperId).join("\n")}\n`, 404);
}
