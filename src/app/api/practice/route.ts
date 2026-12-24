import { practiceRows } from "@/lib/progress";
import { getUser } from "@/lib/session";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mode = params.get("mode") === "nonuni" ? "nonuni" : "uni";
  return Response.json({ mode, questions: await practiceRows(await getUser(), mode, params.get("course") || undefined) },
    { headers: { "Cache-Control": "no-store", "Content-Disposition": "attachment; filename=practice.json" } });
}
