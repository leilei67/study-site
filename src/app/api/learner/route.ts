import { playbook } from "@/lib/learner/core";
import { getProfile } from "@/lib/learner/store";

/** Downloads the memory: everything (?kind=profile), or only what can be shared with another learner. */
export async function GET(request: Request) {
  const full = new URL(request.url).searchParams.get("kind") === "profile";
  const profile = await getProfile();
  return new Response(JSON.stringify(full ? profile : playbook(profile), null, 2), { headers: {
    "Content-Type": "application/json", "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename=${full ? "learner-profile" : "teaching-playbook"}.json` } });
}
