import type { Mark } from "../paper-marks.ts";

export const categories = ["Execution", "Rigour", "Concept", "Recognition", "Interpretation", "Time", "Presentation", "Incomplete", "Implementation"] as const;
export const help = ["independent", "hint", "solution", "unknown"] as const;
type Help = typeof help[number];
export type Check = {
  kind: "upsolve" | "retest"; date: string; result: "correct" | "partial" | "miss";
  help: Help; note: string;
};
export type Part = Mark & {
  part: string; topic: string; evidence: string; issue?: typeof categories[number];
  page?: number; subtotal?: boolean; hypothesis?: string; help?: Help; reviews?: Check[];
};
export type RecordFile = { version: 1; date: string; parts: Part[] };
export type Archive = {
  course: string; title: string; original: Mark; upsolved: Mark | null; transcript: boolean;
  headings?: string[]; script: boolean; reflection: boolean; date: string; parts: Part[]; warning?: string;
};
export type Entry = Part & Pick<Archive, "course" | "title" | "date" | "transcript">;
export function entriesOf(paper: Archive): Entry[] {
  const {course,title,date,parts,headings} = paper;
  return parts.map(p => ({...p,course,title,date,transcript: !!headings?.includes(p.part)}));
}
const day = (s: string) => Date.parse(s + "T00:00:00Z") / 86400000;
const validDay = (s: string) => typeof s === "string" && Number.isInteger(day(s)) && new Date(day(s) * 86400000).toISOString().slice(0,10) === s;
const words = (s: unknown) => typeof s === "string" && !!s.trim();

// Verify the entire attempt before including any evidence. A regrade cannot quietly leave stale scores behind.
export function validateRecord(data: RecordFile, original: Mark) {
  if (data?.version !== 1 || !validDay(data.date) || !Array.isArray(data.parts)) throw Error("Check the record version, date and parts.");
  const seen = new Set<string>();
  let score = 0, total = 0;
  for (const p of data.parts) {
    if (!p || !words(p.part) || seen.has(p.part) || !words(p.topic) || !words(p.evidence) ||
        !Number.isFinite(p.total) || p.total <= 0 || !Number.isFinite(p.score) || p.score < 0 || p.score > p.total ||
        (p.subtotal !== undefined && typeof p.subtotal !== "boolean") ||
        (p.page !== undefined && (!Number.isInteger(p.page) || p.page < 1)) ||
        (p.help !== undefined && !help.includes(p.help)) || (p.hypothesis !== undefined && !words(p.hypothesis)) ||
        (p.score < p.total ? !p.issue || !categories.includes(p.issue) : p.issue !== undefined))
      throw Error("Check the part labels, marks and evidence.");
    seen.add(p.part);
    score += p.score;
    total += p.total;
    let previous = data.date;
    if (p.reviews !== undefined && !Array.isArray(p.reviews)) throw Error("Invalid review list.");
    for (const r of p.reviews ?? []) {
      if (!r || !validDay(r.date) || r.date < previous || !["upsolve","retest"].includes(r.kind) ||
          !["correct","partial","miss"].includes(r.result) || !help.includes(r.help) || !words(r.note))
        throw Error("Check review dates, results and assistance.");
      previous = r.date;
    }
  }
  if (Math.abs(score - original.score) > 1e-6 || Math.abs(total - original.total) > 1e-6)
    throw Error("The breakdown no longer agrees with the original mark.");
  return data;
}

export function progress(p: Entry) {
  const history = p.reviews ?? [];
  const last = history.at(-1);
  const clean = (r: Check) => r.result === "correct" && r.help === "independent";
  let first = p.score === p.total && p.help === "independent" ? p.date : "";
  let retained = false;
  for (const r of history) {
    if (!clean(r)) { first = ""; retained = false; continue; }
    if (first && r.kind === "retest" && day(r.date) - day(first) >= 7) retained = true;
    first ||= r.date;
  }
  const state = retained ? "Retained" : !last ? (p.issue ? "Revisit" : "Full credit")
    : last.result !== "correct" ? "Revisit" : clean(last) ? "Independent" : last.help === "unknown" ? "Recheck" : "Assisted";
  const due = day(last?.date ?? p.date) + (retained ? 28 : state === "Independent" || state === "Full credit" ? 7 : last ? 1 : 0);
  return { state, due: new Date(due * 86400000).toISOString().slice(0,10) };
}

export function profile(archive: Archive[], today: string, course = "") {
  const papers = archive.filter(p => !course || p.course === course);
  const entries = papers.flatMap(entriesOf);
  const groups = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.subtotal) continue;
    const key = JSON.stringify([e.course,e.topic]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }
  const topics = Array.from(groups.values(), rows => {
    const {course,topic} = rows[0];
    const lost = rows.reduce((n,p) => n + p.total - p.score, 0);
    const full = rows.filter(p => p.total === p.score).length;
    const misses = new Set(rows.filter(p => p.issue).map(p => p.title)).size;
    const count = new Set(rows.map(p => p.title)).size;
    return {course, topic, rows, lost, full, misses, count};
  });
  const review = entries.filter(e => !e.subtotal).map(p => ({...p,...progress(p)}));
  const rank = (p: typeof review[number]) => (p.due <= today ? 0 : 10) +
    ["Revisit","Assisted","Recheck","Independent","Full credit","Retained"].indexOf(p.state);
  review.sort((a,b) => rank(a)-rank(b) || (b.total-b.score)-(a.total-a.score) || a.due.localeCompare(b.due));
  const strengths = topics.filter(t => t.full).sort((a,b) => b.full-a.full || a.lost-b.lost);
  const gaps = topics.filter(t => t.lost).sort((a,b) => b.misses-a.misses || b.lost-a.lost);
  const seen = new Set<string>();
  const next = review.filter(p => {
    const key = JSON.stringify([p.course,p.topic]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // Interleave the first due topic of each course before recommending a second from one subject.
  const subjects = new Set<string>();
  const first = next.filter(p => {
    if (p.due > today || subjects.has(p.course)) return false;
    subjects.add(p.course);
    return true;
  });
  return {papers,entries,review,strengths,gaps,next:[...first,...next.filter(p => !first.includes(p))]};
}

// Only the brief goes into teaching prompts. Leave transcripts, conjectures and solutions on disk.
export function paperBrief(data: ReturnType<typeof profile>) {
  if (!data.entries.length) return "";
  const next = data.next.slice(0,5).map(p => p.course + " / " + p.topic + " (" + p.state + ", " + p.due + ")");
  return [
    "My paper history (experimental). When I ask for practice, give one original problem at a time. Wait for my attempt, then hint first.",
    "Full-credit parts, assistance may be unknown — " + (data.strengths.slice(0,5).map(t => t.course + " / " + t.topic + " " + t.full + "/" + t.rows.length).join(", ") || "none"),
    "Next checks — " + next.join(", "),
    "Repeated across papers — " + (data.gaps.filter(t => t.misses > 1).slice(0,4).map(t => t.topic + " (" + t.misses + " papers)").join(", ") || "none"),
    "Do not infer independence from an upsolved total. Do not reveal past-paper solutions."
  ].join("\n").slice(0,1200);
}
