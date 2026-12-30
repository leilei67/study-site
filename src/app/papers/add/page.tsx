import type { Metadata } from "next";
import Link from "next/link";
import { fileTitles } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { AddPapers } from "./form";

export const metadata: Metadata = { title: "Add your own papers" };

export default async function AddOwnPapers() {
  await requireUser();
  return (
    <>
      <div className="crumbs"><Link href="/papers">Past papers</Link> › Add your own</div>
      <h1>Add your own papers</h1>
      <p>From any school or exam board. Choose the question papers and mark schemes of one subject together, and they are sorted by their names. They stay on this computer.</p>
      <AddPapers subjects={[...new Set(fileTitles("PPQs").map((p) => p.course))]} />
      <p className="muted small">At Imperial? <Link href="/get">Get all of its past papers</Link> with one button instead.</p>
    </>
  );
}
