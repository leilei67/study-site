import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { after } from "next/server";
import { haskellStarter } from "@/lib/haskell-starter";
import { STUDY_DIR } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { noteStudy, placeOfPaper } from "@/lib/study-days";
import { OPENED } from "@/lib/study-time";

export async function GET(req: Request, ctx: RouteContext<"/papers/[course]/[title]/starter">) {
  await requireUser();
  const { course, title } = await ctx.params;
  const starter = haskellStarter(STUDY_DIR, { course, title });
  const unavailable = () => new Response("Starter file unavailable.", { status: 404 });
  if (!starter) return unavailable();
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const params = new URL(req.url).searchParams;
  if (params.get("solutions") === "1" && starter.year === "2026") {
    const zip = await readFile(path.join(path.dirname(starter.spec), "Sudoku2026.zip")).catch(() => null);
    if (!zip) return unavailable();
    return new Response(new Uint8Array(zip), { headers: {
      ...headers, "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="Sudoku2026.zip"',
    } });
  }
  const name = params.get("file");
  if (name !== null) {
    const file = starter.files.find(f => f.name === name);
    if (!file || starter.missing.includes(name)) return unavailable();
    // Serve HTML examples as source, never as executable pages on the study site.
    return new Response(new Uint8Array(await readFile(file.path)), { headers: {
      ...headers, "Content-Type": name.endsWith(".pdf") ? "application/pdf" : "text/plain; charset=utf-8",
      "Content-Disposition": `inline; filename="${path.basename(name)}"`,
    } });
  }
  if (starter.missing.length) return unavailable();
  const zip = new JSZip();
  for (const file of starter.bundle) zip.file(file.name, await readFile(file.path));
  after(async () => noteStudy((await requireUser()).id, placeOfPaper({ course, title }), OPENED)); // I start the test in my editor, which the site cannot see
  const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return new Response(new Uint8Array(bytes), { headers: {
    ...headers, "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="Haskell-January-${starter.year}.zip"`,
  } });
}
