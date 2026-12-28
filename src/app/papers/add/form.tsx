"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { goodNames, guessPapers, KINDS, type Kind } from "@/lib/own-papers";
import { addPaper } from "./actions";

type Row = { file: File; title: string; kind: Kind | ""; state: "" | "busy" | "done"; wrong: string };
const inOrder = new Intl.Collator("en", { numeric: true }).compare, MAX = 80_000_000; // next.config.ts allows 90 MB

/** Choose PDFs, look over what they were taken for, and add them. They are sent one at a time, so one bad file does not stop the rest. */
export function AddPapers({ subjects }: { subjects: string[] }) {
  const [rows, setRows] = useState<Row[]>([]), [subject, setSubject] = useState(""), [note, setNote] = useState("");
  const [pending, start] = useTransition(), router = useRouter();
  const change = (file: File, to: Partial<Row>) => setRows((rows) => rows.map((r) => (r.file === file ? { ...r, ...to } : r)));
  const next = rows.filter((r) => r.kind && r.state !== "done"), papers = new Set(next.map((r) => r.title.toLowerCase())).size;

  function choose(files: File[]) {
    const sorted = files.sort((a, b) => inOrder(a.name, b.name)), guesses = guessPapers(sorted), found = [...new Set(guesses.map((g) => g.course).filter(Boolean))];
    setRows(sorted.map((file, i) => ({ file, title: guesses[i].title, kind: guesses[i].kind, state: "" as const, wrong: "" })).sort((a, b) => inOrder(a.title, b.title) || inOrder(a.kind || "Z", b.kind || "Z")));
    setSubject(found.length === 1 ? found[0] : found.length ? "" : subject);
    setNote(found.length > 1 ? `These look like more than one subject: ${found.join(", ")}. Choose the files of one at a time.` : "");
  }

  function add() {
    start(async () => {
      let failed = false;
      for (const r of next) {
        const form = new FormData();
        for (const [name, value] of Object.entries({ course: subject, title: r.title, kind: r.kind })) form.set(name, value);
        form.set("file", r.file);
        change(r.file, { state: "busy", wrong: "" });
        const wrong = !goodNames(subject.trim(), r.title.trim()) ? "Use only letters without accents, numbers, spaces and . , & ' - ( ) in names."
          : r.file.size > MAX ? "This file is over 80 MB." : await addPaper(form).catch(() => "Not added. Is the site still running?");
        change(r.file, wrong ? { state: "", wrong } : { state: "done" });
        failed ||= !!wrong;
      }
      if (!failed) router.push("/papers");
    });
  }

  return (
    <form className="add-papers card" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <label>PDFs<input type="file" multiple accept="application/pdf,.pdf" disabled={pending} onChange={(e) => choose(Array.from(e.target.files ?? []))} /></label>
      {rows.length > 0 && <>
        <label>Subject<Dropdown free label="Subject" required value={subject} maxLength={60} placeholder="Like Further Maths" disabled={pending} onChange={setSubject} options={subjects.map((s) => ({ value: s, label: s }))} /></label>
        {note && <p className="flash err small" role="alert">{note}</p>}
        <table className="t compact">
          <thead><tr><th>Paper</th><th>What it is</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.file.name} ${r.file.size}`} className={r.kind ? undefined : "left-out"}>
                <td>
                  <input type="text" required={!!r.kind} value={r.title} maxLength={100} aria-label={`Name of the paper in ${r.file.name}`} disabled={pending || r.state === "done" || !r.kind} onChange={(e) => change(r.file, { title: e.target.value, wrong: "" })} />
                  <div className="small muted">{r.file.name}</div>
                  {r.wrong && <div className="mark-error" role="alert">{r.wrong}</div>}
                </td>
                <td>{r.state ? <span role="status">{r.state === "done" ? "✓ Added" : "Adding…"}</span> : (
                  <Dropdown value={r.kind} label={`What ${r.file.name} is`} disabled={pending} onChange={(kind) => change(r.file, { kind: kind as Row["kind"], wrong: "" })}
                    options={[...KINDS.map((k) => ({ value: k, label: k })), { value: "", label: "Leave out" }]} />
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div><button className="btn" disabled={pending || !next.length}>{pending ? "Adding…" : `Add ${papers} paper${papers === 1 ? "" : "s"}`}</button></div>
      </>}
    </form>
  );
}
