import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { allUnits } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { renderMath } from "@/lib/rich";
import { getWiki } from "@/lib/wiki";
import { StateLegend, WikiList } from "./wiki-list";
import { SubmoduleTable } from "./submodules";

export const metadata: Metadata = { title: "Module wiki" };

export default async function WikiHome() {
  const wiki = getWiki();
  const { byUnit } = await progressFor(await requireUser());
  const inModule = new Set(wiki.pages.flatMap((m) => m.units));
  const shown = wiki.pages.filter((m) => m.units.length || m.stub), subjects = wiki.subjects.filter((s) => shown.some((m) => m.subject === s.letter)); // a module can be for units that are not on this Mac
  const loose = allUnits().filter((u) => !inModule.has(u.code));
  return (
    <>
      <h1>📖 Module wiki</h1>
      <div className="wiki-article" dangerouslySetInnerHTML={{ __html: renderMath(wiki.home) }} />
      <nav className="chips" aria-label="Subjects">
        {subjects.map((s) => <a key={s.letter} href={`#subj-${s.letter}`}>{s.name}</a>)}
      </nav>
      <StateLegend />
      {subjects.map((s) => (
        <section key={s.letter} id={`subj-${s.letter}`}>
          <h2 className="subject-head">{s.name}</h2>
          <WikiList pages={shown.filter((m) => m.subject === s.letter)} byUnit={byUnit} />
        </section>
      ))}
      {loose.length > 0 && <>
        <h2 className="subject-head">Not in a module yet</h2>
        <p className="small muted">Add these unit codes to a page in <code>wiki/</code> to file them under a module.</p>
        <SubmoduleTable units={loose} byUnit={byUnit} />
      </>}
      <p className="small muted wiki-credit">Page format adapted from the <a href="https://catalog.evanchen.cc" target="_blank" rel="noreferrer">OTIS unit wiki</a>.</p>
    </>
  );
}
