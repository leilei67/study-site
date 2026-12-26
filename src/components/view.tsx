import { cookies } from "next/headers";

/** Simple view: the same site with one column, a short menu and only the essentials on each page. Its look is src/app/simple.css. */
export async function simpleView() {
  return (await cookies()).get("view")?.value === "simple";
}

async function choose(form: FormData) {
  "use server";
  (await cookies()).set("view", form.get("view") === "simple" ? "simple" : "full", { path: "/", maxAge: 31536000, sameSite: "lax" });
}

export function ViewSwitch({ simple }: { simple: boolean }) {
  return <form action={choose}><button className="mode" name="view" value={simple ? "full" : "simple"}>{simple ? "Full view" : "Simple view"}</button></form>;
}

const VIEWS = [["full", "Full", "Everything: levels, pictures, sidebar and activity"], ["simple", "Simple", "Only units, problems, hints and papers, on a plain page"]];

export async function ViewPicker() {
  const now = await simpleView() ? "simple" : "full";
  return (
    <form action={choose} className="themes" role="group" aria-label="View">
      {VIEWS.map(([value, label, about]) => (
        <button key={value} name="view" value={value} aria-pressed={now === value}>
          <span><b>{label}</b><br /><span className="small muted">{about}</span></span>
        </button>
      ))}
    </form>
  );
}
