import "server-only";
import { cookies } from "next/headers";

const COOKIE = "papers-hidden";

/** What I unticked under "View" on /papers, like "type/May" or "course/Analysis". It lists what is hidden, so a new course or type shows up by itself. */
export async function hiddenFromPapers(): Promise<string[]> {
  try {
    const keys: unknown = JSON.parse((await cookies()).get(COOKIE)?.value ?? "[]");
    return Array.isArray(keys) ? keys.filter((k) => typeof k === "string") : [];
  } catch { return []; }
}

export async function showInPapers(key: string, shown: boolean) {
  const others = (await hiddenFromPapers()).filter((k) => k !== key);
  (await cookies()).set(COOKIE, JSON.stringify(shown ? others : [...others, key]), { path: "/", maxAge: 31536000, sameSite: "lax" });
}
