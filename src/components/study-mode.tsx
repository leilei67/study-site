import { cookies } from "next/headers";

export async function currentMode() {
  return (await cookies()).get("study-mode")?.value === "nonuni" ? "nonuni" : "uni";
}

export function StudyMode({ mode }: { mode: string }) {
  async function choose(form: FormData) {
    "use server";
    (await cookies()).set("study-mode", form.get("mode") === "nonuni" ? "nonuni" : "uni",
      { path: "/", maxAge: 31536000, sameSite: "lax" });
  }
  return <form action={choose} className="row modes" aria-label="Study mode">
    {["uni", "nonuni"].map(m => <button key={m} name="mode" value={m} aria-pressed={mode === m}
      className={`btn sm ${mode === m ? "green" : "out"}`}>{m === "uni" ? "♠ Uni" : "♣ Non-uni"}</button>)}
  </form>;
}
