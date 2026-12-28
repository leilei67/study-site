import type { Metadata } from "next";
import Link from "next/link";
import { currentMode, StudyMode } from "@/components/study-mode";
import { getUnit, unitThumb } from "@/lib/content";
import { stateOf, type State } from "@/lib/install-unit";
import { ownUnits } from "@/lib/own-units";
import { requireUser } from "@/lib/session";
import { catalogue, paperCatalogue, SITE } from "@/lib/sheets-site";
import { GetButton } from "./form";

export const metadata: Metadata = { title: "Get sheets" };

const ROW: Record<State, string> = { add: "new", update: "pend", have: "done", mine: "done", shut: "dropped" };
/** The address in a pass, only to show it. The website checks the pass. */
function emailIn(pass: string): string {
  try { return String(JSON.parse(Buffer.from(pass.split(".")[1], "base64url").toString()).sub); } catch { return "someone"; }
}

/** Sheets and past papers from the website, added with one click. "Add to my app" there opens this page with ?sheet= or ?papers= and, for people who are signed in, ?pass=. */
export default async function GetSheets({ searchParams }: PageProps<"/get">) {
  await requireUser();
  const { sheet, papers: wanted, pass: given } = await searchParams, pass = typeof given === "string" ? given : undefined;
  const [found, papers, mode] = await Promise.all([catalogue(), paperCatalogue(), currentMode()]);
  if (!found) return (
    <>
      <h1>Get sheets</h1>
      <p>The website with the sheets (<a href={SITE}>{SITE}</a>) did not answer. Everything you already have still works.</p>
    </>
  );
  const own = new Map(ownUnits().map((u) => [u.code, u]));
  const all = found.sheets.map((s) => {
    const unit = getUnit(s.code);
    return { ...s, state: stateOf({ ...s, open: s.open || !!pass }, own.get(s.code), unit), thumb: unit && unitThumb(unit) };
  });
  const first = pass ? { pass, next: "list" as const } : {}; // on arrival from the website, any button signs the app in too
  const asked = all.find((s) => s.code === sheet), shown = all.filter((s) => s.mode === mode), old = all.filter((s) => s.state === "update").map((s) => s.code);
  return (
    <>
      <h1>Get sheets</h1>
      {asked ? (
        <div className="card soft">
          <h2 style={{ marginTop: 0 }}>{asked.title}</h2>
          <p>{asked.subject} · {asked.problems} problems with hints and solutions</p>
          {asked.state === "add" || asked.state === "update" ? <GetButton codes={[asked.code]} pass={pass} next="unit" label={asked.state === "add" ? "Add to my app" : "Update"} busy="Getting it…" />
            : asked.state === "shut" ? <p>This sheet is for people at Imperial. <a href={`${SITE}/app?sheet=${asked.code}`}>Sign in with your Imperial email</a> to get it.</p>
            : <p>{asked.state === "mine" ? "You have your own version, made on this Mac." : "You already have it."} <Link href={`/unit/${asked.code}`}>Open it</Link></p>}
        </div>
      ) : pass && !wanted && (
        <div className="card soft">
          <p>Sign this app in to the sheets website as <b>{emailIn(pass)}</b>?</p>
          <GetButton pass={pass} next="list" label="Sign in" busy="Signing in…" />
        </div>
      )}
      {!!papers?.all && (
        <div className="card soft">
          <h2 style={{ marginTop: 0 }}>Past papers</h2>
          {!papers.missing.length ? <p>✓ All {papers.all} files are in your library. <Link href="/papers">Open past papers</Link></p>
            : papers.open || pass ? <>
              <p>{papers.missing.length === papers.all ? `${papers.all} files` : `${papers.missing.length} of ${papers.all} files are new`} ({Math.max(1, Math.round(papers.missing.reduce((n, f) => n + f.size, 0) / 1e6))} MB). They go in your library folder. Nothing that is there is replaced.</p>
              <GetButton papers pass={pass} next="papers" label="Get all past papers" busy="Downloading. This can take a minute…" />
            </> : <p>{papers.all} files, for people at Imperial. <a href={`${SITE}/app?papers=1`}>Sign in with your Imperial email</a> to get them all.</p>}
          <p>Not at Imperial, or have others? <Link href="/papers/add">Add your own papers</Link>. That needs no sign-in.</p>
        </div>
      )}
      <p className="muted small">From <a href={SITE}>the sheets website</a>. Updating a sheet brings its new hints and solutions, and keeps your work and points.{" "}
        {found.email ? <>Signed in as {found.email}.</> : all.some((s) => s.state === "shut") && <><a href={`${SITE}/app`}>Sign in with your Imperial email</a> to get the locked ones.</>}</p>
      <div className="row spread">
        <StudyMode mode={mode} />
        {old.length > 1 && <GetButton {...first} codes={old} label={`Update all ${old.length}`} busy="Updating…" />}
      </div>
      {!shown.length && <p className="muted">No sheets here yet.</p>}
      {[...Map.groupBy(shown, (s) => s.subject)].map(([subject, sheets]) => (
        <div key={subject} className="book">
          <h3>{subject}</h3>
          {sheets.map((s) => (
            <div key={s.code} className={`module ${ROW[s.state]}`}>
              <div className="module-top get-row">
                <span className="cd">{s.code}</span>
                {s.thumb && <img src={s.thumb} alt="" />}
                <div className="nm">
                  {s.state === "have" || s.state === "mine" ? <Link href={`/unit/${s.code}`}>{s.title}</Link> : <b>{s.title}</b>}
                  <div className="sub">{s.problems} problems · {s.target}{s.mode === "uni" ? "♠" : "♣"} to finish{s.access === "imperial" && " · Imperial only"}</div>
                </div>
                {s.state === "add" ? <GetButton small {...first} codes={[s.code]} label="Add" busy="Adding…" name={`Add ${s.title}`} />
                  : s.state === "update" ? <GetButton small {...first} codes={[s.code]} label="Update" busy="Updating…" name={`Update ${s.title}`} />
                  : s.state === "shut" ? <a className="btn sm out" href={`${SITE}/app?sheet=${s.code}`} aria-label={`Sign in to get ${s.title}`}>Sign in</a>
                  : <span className="small">{s.state === "mine" ? "Your own version" : "✓ You have it"}</span>}
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
