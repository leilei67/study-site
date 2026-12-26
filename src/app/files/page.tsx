import type { Metadata } from "next";
import Link from "next/link";
import path from "node:path";
import { listAiChats } from "@/lib/ai-chats";
import { handoutJobs, saveContext, unitFrom } from "@/lib/context";
import { handoutPrompt } from "@/lib/handout-prompt";
import { fileHref, papers, STUDY_DIR, type LibFile, type Section } from "@/lib/library";
import { FILE_MANAGER } from "@/lib/platform";
import { CopyProject } from "@/app/chats/ai-client";
import { CopySmall } from "@/components/forms";
import { openStudyFolder, showInFinder } from "./actions";

const SECTIONS: Section[] = ["Problem sheets", "Notes"]; // past papers have their own page

function Files({ files, notes }: { files: LibFile[]; notes: boolean }) {
  return files.map((f) => (
    <div key={f.path} className="file">
      {f.ok ? <a href={fileHref(f)} target="_blank">{notes ? "Open" : f.role}</a> : <span className="badge req">{f.role} missing</span>}{" "}
      {f.ok && <form action={showInFinder.bind(null, f.path)} className="inline"><button className="linklike small muted" title={f.from ? `Copied from ${f.from}` : undefined}>Show in {FILE_MANAGER}</button></form>}
    </div>
  ));
}

export const metadata: Metadata = { title: "Files" };

export default async function FilesPage({ searchParams }: PageProps<"/files">) {
  const picked = String((await searchParams).course ?? "");
  saveContext();
  const all = papers(SECTIONS), ai = await listAiChats(), { folders, jobs } = handoutJobs();
  const courses = [...new Set(all.map((p) => p.course))].sort();
  return (
    <>
      <div className="row spread"><h1>Files</h1><form action={openStudyFolder}><button className="btn sm">Open folder in {FILE_MANAGER}</button></form></div>
      <p className="muted small">Copies of your files, all in <code>study-site/{path.basename(STUDY_DIR)}</code>. To add one, put it in a course&apos;s folder there. Name papers “Sheet 8 - Questions.pdf” and “Sheet 8 - Solutions.pdf”. Past papers are under <Link href="/papers">Past papers</Link>.</p>
      {!all.length && <p className="card soft">The folder {STUDY_DIR} is empty or missing.</p>}
      <nav className="toggles" aria-label="Course">
        {["", ...courses].map((c) => <Link key={c} href={c ? `/files?course=${encodeURIComponent(c)}` : "/files"} aria-current={c === picked ? "page" : undefined}>{c || "All courses"}</Link>)}
      </nav>
      {SECTIONS.map((section) => {
        const mine = all.filter((p) => p.section === section && (!picked || p.course === picked)), notes = section === "Notes";
        if (!mine.length) return null;
        return (
          <section key={section}>
            <h2 className="sec-title">{section}</h2>
            {courses.filter((c) => mine.some((p) => p.course === c)).map((course) => {
              const list = mine.filter((p) => p.course === course);
              return (
                <details key={course} className="study-panel" open={!!picked}>
                  <summary>{course} <span className="muted small">{list.length}</span></summary>
                  <table className="t"><thead><tr><th>Name</th><th>Files</th>{!notes && <><th>Handout</th><th>Chats</th></>}</tr></thead>
                    <tbody>{list.map((p) => {
                      const unit = notes ? null : unitFrom(p), job = jobs.find((j) => j.key === p.key), n = ai.filter((c) => c.paper === p.key).length;
                      return (
                        <tr key={p.title + p.key}>
                          <td><b>{p.title}</b></td>
                          <td className="small"><Files files={p.files} notes={notes} /></td>
                          {!notes && <><td className="small">{unit ? <Link href={`/unit/${unit.code}`}>Unit {unit.code}</Link> : job && <CopySmall label="Copy handout prompt" text={handoutPrompt(folders, job)} />}</td>
                            <td>{n > 0 && <Link href={`/chats?paper=${p.key}`}>{n}</Link>}{" "}
                              {p.files.some((f) => f.ok && f.role === "Questions") && <CopyProject short id={p.key} />}</td></>}
                        </tr>
                      );
                    })}</tbody></table>
                </details>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
