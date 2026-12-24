import { cookies } from "next/headers";

/** Looks defined in src/app/themes.css. "classic" is globals.css on its own. */
const THEMES = {
  classic: ["Classic", "The original OTIS look"],
  "plum-light": ["Plum light", "Classic, with lavender instead of mint"],
  "plum-dark": ["Plum dark", "Classic, on deep plum"],
};

const known = (value: unknown) => (typeof value === "string" && Object.hasOwn(THEMES, value) ? value : "classic");

export async function currentTheme() {
  return known((await cookies()).get("theme")?.value);
}

export async function ThemePicker() {
  const theme = await currentTheme();
  async function choose(form: FormData) {
    "use server";
    (await cookies()).set("theme", known(form.get("theme")), { path: "/", maxAge: 31536000, sameSite: "lax" });
  }
  return (
    <form action={choose} className="themes" role="group" aria-label="Theme">
      {Object.entries(THEMES).map(([value, [label, about]]) => (
        <button key={value} name="theme" value={value} aria-pressed={theme === value}>
          <span className={`swatch ${value}`} aria-hidden />
          <span><b>{label}</b><br /><span className="small muted">{about}</span></span>
        </button>
      ))}
    </form>
  );
}
