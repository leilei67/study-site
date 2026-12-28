import type { Metadata } from "next";
import { FileForm } from "@/components/forms";
import { fmtDate } from "@/components/ui";
import { brief, counts, topicStates } from "@/lib/learner/core";
import { getProfile } from "@/lib/learner/store";
import { closeGap, forget, importMemory, saveAbout } from "./actions";

const TONE = { secure: "ok", learning: "blue", shaky: "req" } as const;

export const metadata: Metadata = { title: "What AI knows" };

export default async function LearnerPage() {
  const p = await getProfile();
  const topics = topicStates(p), open = p.gaps.filter((g) => !g.closed), latest = topics[0] ?? { course: "", topic: "" };
  const told = brief(p, latest);
  return (
    <>
      <h1>What AI knows about me <small className="badge">unfinished</small></h1>
      <p className="muted">Built from your marked solutions, results and chats. Only a short extract goes with each message, however much is stored.</p>

      <h2>Topics</h2>
      {topics.length === 0 && <p className="card soft">Nothing yet. Send a solution or record a result on a question.</p>}
      {topics.length > 0 && <table className="t"><thead><tr><th>Topic</th><th>State</th><th>Last worked on</th></tr></thead>
        <tbody>{topics.map((t) => <tr key={`${t.course}/${t.topic}`}><td>{t.topic} <span className="muted small">{t.course}</span></td>
          <td><span className={`badge ${TONE[t.state]}`}>{t.state}</span></td><td className="small">{fmtDate(new Date(t.last))}</td></tr>)}</tbody></table>}
      <p className="small muted">Secure means the last two questions were solved without help, at least a day apart.</p>

      <h2>Gaps to close</h2>
      {open.length === 0 && <p className="muted">No open gaps.</p>}
      {open.map((g) => (
        <div key={g.id} className="row spread memory">
          <span>{g.text} <span className="muted small">{g.course} · {g.topic}{g.seen.length > 1 && ` · seen on ${g.seen.length} questions`}</span></span>
          <span className="row">
            <form action={closeGap.bind(null, g.id)}><button className="btn sm out">Fixed</button></form>
            <form action={forget.bind(null, "gaps", g.id)}><button className="btn sm out danger">Not true</button></form>
          </span>
        </div>
      ))}

      <h2>How to explain things to me</h2>
      {p.approaches.length === 0 && <p className="muted">Claude adds these as it explains things. Use “This helped” and “Didn’t help” under its replies to teach it faster.</p>}
      {p.approaches.map((a) => {
        const { worked, failed } = counts(a);
        return (
          <div key={a.id} className="row spread memory">
            <span>{a.text} <span className="muted small">{worked + failed ? `helped ${worked}, didn’t ${failed}` : a.seed ? "from other learners, not tried yet" : "not judged yet"}</span></span>
            <form action={forget.bind(null, "approaches", a.id)}><button className="btn sm out danger">Forget</button></form>
          </div>
        );
      })}

      <h2>About me</h2>
      <form action={saveAbout} className="stack">
        <label>Name<input type="text" name="name" defaultValue={p.name} maxLength={80} /></label>
        <label>Level and background<input type="text" name="about" defaultValue={p.about} maxLength={300} /></label>
        <label>How I like things explained<textarea name="prefs" defaultValue={p.prefs} maxLength={500} placeholder="e.g. Show me an example before the definition. Be blunt when marking." /></label>
        <div><button className="btn">Save</button></div>
      </form>

      <h2>Export and import</h2>
      <div className="btnrow">
        <a className="btn" href="/api/learner?kind=playbook" download>Teaching playbook</a>
        <a className="btn out" href="/api/learner?kind=profile" download>My full profile</a>
      </div>
      <p className="small muted">The playbook holds only ways of explaining and how often they worked, so you can start another learner with it. Check its wording before you share it. The full profile is private: use it for a backup or your other computer.</p>
      <FileForm action={importMemory} name="file" accept=".json" label="Playbook or profile" button="Import" />

      <details className="study-panel"><summary>What is sent with a message ({told.length} characters)</summary>
        <pre className="code">{told}</pre>
      </details>
    </>
  );
}
