import { cookies } from "next/headers";

/** Whether the sidebar has the parts that are not finished yet (UNFINISHED in sidebar.tsx). Off until switched on. */
export async function showsUnfinished() {
  return (await cookies()).get("unfinished")?.value === "on";
}

export async function UnfinishedPicker() {
  const shown = await showsUnfinished();
  async function choose(form: FormData) {
    "use server";
    (await cookies()).set("unfinished", form.get("unfinished") === "on" ? "on" : "off", { path: "/", maxAge: 31536000, sameSite: "lax" });
  }
  return (
    <form action={choose} className="themes" role="group" aria-label="View unfinished parts">
      {[["on", "On", "Shows Coding, Chats, What AI knows and Download Anki deck in the sidebar"], ["off", "Off", "Leaves them out until they are ready"]].map(([value, label, about]) => (
        <button key={value} name="unfinished" value={value} aria-pressed={shown === (value === "on")}>
          <span><b>{label}</b><br /><span className="small muted">{about}</span></span>
        </button>
      ))}
    </form>
  );
}
