import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getUnit } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { renderMath } from "@/lib/rich";
import { getWiki } from "@/lib/wiki";
import { SubmoduleTable } from "../../submodules";

export async function generateMetadata({ params }: PageProps<"/wiki/[subject]/[slug]">): Promise<Metadata> {
  const { subject, slug } = await params;
  return { title: getWiki().pages.find((p) => p.subject === subject && p.slug === slug)?.title };
}

export default async function ModulePage({ params }: PageProps<"/wiki/[subject]/[slug]">) {
  const user = await requireUser();
  const { subject, slug } = await params;
  const wiki = getWiki();
  const page = wiki.pages.find((p) => p.subject === subject && p.slug === slug);
  if (!page) notFound();
  const subjectName = wiki.subjects.find((s) => s.letter === subject)?.name ?? subject;
  const units = page.units.map(getUnit).filter((u) => u !== null);
  const { byUnit } = await progressFor(user);
  const progress = units.map((u) => byUnit.get(u.code)!);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const earned = (["uni", "nonuni"] as const).flatMap((mode) => {
    const mine = progress.filter((p) => (p.unit.mode ?? "nonuni") === mode);
    return mine.length ? [`${sum(mine.map((p) => p.clubs))}${mode === "uni" ? "♠" : "♣"}`] : [];
  });
  const rows: [string, ReactNode][] = [
    ["Classification", page.classification],
    ["Submodules", page.units.join(", ") || "none yet"],
    ["Problems", sum(units.map((u) => u.problems.length))],
    ["Solved", sum(progress.map((p) => p.solved.size))],
    ["Earned", earned.join(", ") || "—"],
    ["Hours", Math.round(sum(progress.map((p) => p.hours)) * 10) / 10],
  ];
  return (
    <>
      <div className="crumbs"><Link href="/wiki">Wiki</Link> › <Link href={`/wiki#subj-${subject}`}>{subjectName}</Link></div>
      <h1>{page.icon} {page.title}</h1>
      {page.stub && <div className="card soft small"><b>Coming soon.</b> This module has no submodules yet.</div>}
      <div className="wiki-page">
        <aside className="infobox">
          <h2>{page.title}</h2>
          <div className="infobox-icon" aria-hidden>{page.icon}</div>
          <table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
        </aside>
        {page.description && <blockquote className="unit-quote" dangerouslySetInnerHTML={{ __html: renderMath(page.description) }} />}
        <div className="wiki-article" dangerouslySetInnerHTML={{ __html: renderMath(page.html) }} />
      </div>
      {units.length > 0 && <>
        <h2 id="submodules">My progress</h2>
        <SubmoduleTable units={units} byUnit={byUnit} />
      </>}
    </>
  );
}
