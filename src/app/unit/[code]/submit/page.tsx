import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getUnit, isCoding } from "@/lib/content";
import { tracksStudy } from "@/lib/study-days";
import { progressFor, RESULTS } from "@/lib/progress";
import { submitPset } from "@/app/pset-actions";
import { SubmitForm } from "./form";

export async function generateMetadata({ params }: PageProps<"/unit/[code]/submit">): Promise<Metadata> {
  const { code } = await params;
  return { title: `Record work on ${code}` };
}

export default async function Submit({ params }: PageProps<"/unit/[code]/submit">) {
  const user = await requireUser();
  const { code } = await params;
  const unit = getUnit(code);
  if (!unit) notFound();
  const suit = unit.mode === "uni" ? "♠" : "♣";
  const { byUnit, hintViews } = await progressFor(user);
  const prog = byUnit.get(code)!;
  const hinted = new Set(hintViews.filter((h) => h.pct > 0 && h.pct <= 100).map((h) => h.problem));
  return (
    <>
      <div className="crumbs"><Link href={`/unit/${code}`}>{unit.chapterTitle}</Link></div>
      <h1>Record work</h1>
      <p className="muted">Results and hours count straight away. Photos are optional. Target {unit.target[0]}{suit}, max {unit.total}{suit}.</p>
      <SubmitForm suit={suit} coding={isCoding(unit)} tracked={await tracksStudy(user.id)}
        problems={unit.problems.map(({ code, n, title, points, required, link }) => ({
          code, n, title, points, required, judge: link, credited: prog.credited.has(code),
          initial: prog.marked.has(code) ? (hinted.has(code) ? "solved-hints" : "solved") : "",
        }))}
        results={RESULTS.map(([k, v]) => [k, v])}
        action={submitPset.bind(null, code)}
      />
    </>
  );
}
