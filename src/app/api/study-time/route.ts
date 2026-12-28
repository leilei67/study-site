import { requireUser } from "@/lib/session";
import { noteStudy } from "@/lib/study-days";
import { signOf } from "@/lib/study-signs";
import { STUDY_PAGE } from "@/lib/study-time";

/** Takes the path of the study page I am active on, or that I left (?left), from components/study-timer.tsx. */
export async function POST(req: Request) {
  const path = await req.text();
  if (path.length > 1000 || !STUDY_PAGE.test(path)) return new Response(null, { status: 400 });
  await noteStudy((await requireUser()).id, ...signOf(path, new URL(req.url).searchParams.has("left")));
  return new Response(null, { status: 204 });
}
