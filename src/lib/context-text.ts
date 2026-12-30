import { counts, topicStates, type Profile } from "./learner/core.ts";
import { refOf } from "./ai-log.ts";
import { nameChat } from "./paper-marks.ts";

// The texts an AI outside this site is given, so that it need not work anything out itself. Pure functions.

const list = (title: string, items: string[]) => (items.length ? `${title}\n${items.map((i) => `- ${i}`).join("\n")}\n` : "");

/** What I know, in one course or all: results per topic, open gaps, cards I keep forgetting. */
export function knowText(p: Profile, forgotten: string[], course = ""): string {
  const here = (x: { course: string }) => !course || x.course === course, states = topicStates(p).filter(here), of = (s: string) => states.filter((t) => t.state === s).slice(0, 25).map((t) => `${t.course}: ${t.topic}`);
  const gaps = p.gaps.filter((g) => !g.closed && here(g)).sort((a, b) => b.seen.length - a.seen.length || b.at.localeCompare(a.at)).slice(0, 15);
  return [
    list("Secure (do not reteach):", of("secure")), list("Still learning:", of("learning")), list("Shaky (last attempt failed):", of("shaky")),
    list("Mistakes to watch for:", gaps.map((g) => `${g.course}, ${g.topic}: ${g.text}`)), list("Anki cards I keep forgetting:", forgotten),
  ].filter(Boolean).join("\n") || "Nothing recorded yet.\n";
}

const RULES = `- During practice, start from the working I have already shown. If there is none, ask what I have tried. Stay with my notation and method while they work.
- Say what is correct and why. Distinguish a false claim from a true claim missing a reason. Point to the first gap, check the relevant hypotheses and give the smallest useful push as one question. Let me try it.
- Follow the hints in order. If I am still stuck, try a small example or counterexample, then connect it to the precise general step. Explain what in the question suggests the move. If I have solved it, ask me to summarise that clue in one sentence.
- When I ask what an examiner requires, separate the minimum justification for credit from optional detail. Cite only results you can verify in my notes, using their names and numbers.
- Keep practice replies short and use LaTeX for maths. Keep the hints and solutions private during practice unless I say I have given up.
- When I request a finished-paper report, follow the marking prompt instead. Give full corrections, explain credit and deductions, and use Typst for the saved report.`;

/** How to teach me: the rules, my wishes, and which ways of explaining worked. */
export function teachText(p: Profile): string {
  const tried = p.approaches.map((a) => ({ text: a.text, ...counts(a) }));
  const line = (a: (typeof tried)[number]) => `${a.text} (worked ${a.worked}, failed ${a.failed})`;
  return [
    [p.about && `I am: ${p.about}`, p.prefs && `I asked for: ${p.prefs}`, RULES].filter(Boolean).join("\n") + "\n",
    list("Ways of explaining that work for me:", tried.filter((a) => a.worked > a.failed).sort((a, b) => b.worked - a.worked).slice(0, 10).map(line)),
    list("Ways of explaining to avoid:", tried.filter((a) => a.failed > a.worked).slice(-8).map(line)),
  ].filter(Boolean).join("\n");
}

export type PackQuestion = { label: string; topic: string; status: string; statement: string; hints: { pct: number; text: string }[]; solution: string; soFar: string };
export type Pack = { key: string; name: string; title: string; course: string; questions: PackQuestion[]; notes: string };

/** Everything about one unit. */
export function packText(s: Pack): string {
  return [
    `# ${s.title} (${s.course})\n\n${refOf(s.key)}\n`,
    "## Questions\n",
    ...s.questions.map((q) => [
      `### Question ${q.label}${q.topic && ` (${q.topic})`}`, `My progress: ${q.status}${q.soFar && `. ${q.soFar}`}`, q.statement,
      q.hints.length ? `Hints, for you only (how far into the solution):\n${q.hints.map((h) => `- ${h.pct}%: ${h.text}`).join("\n")}` : "",
      q.solution && `Solution, for you only:\n${q.solution}`,
    ].filter(Boolean).join("\n\n") + "\n"),
    s.notes ? `## Results from my lecture notes and Anki deck\n\n${s.notes}\n` : "",
  ].filter(Boolean).join("\n");
}

/** One message for a new chat in ChatGPT or Claude: how to teach me, what I know, and the unit. */
export const chatText = (p: Profile, s: Pack, forgotten: string[], practice = "") => `${nameChat(s.name)}

You are my tutor for these problems. Everything you need is below, so do not search for more. Read any photos or PDF of my working first. If unclear, ask ${s.questions.length > 1 ? "which question I am on and " : ""}what I have tried.

## How to teach me

${teachText(p)}
## What I know

${knowText(p, forgotten, s.course)}
${practice && practice + "\n"}${packText(s)}`;

export type Project = { name: string; about: string; key: string; question: string; files: [what: string, path: string][]; solutions: boolean };

/** One message for a chat that can open files on this computer: what to call it, and where everything is. */
export const projectText = (p: Project) => `${nameChat(p.name)}

Help me with ${p.about}. These are the files:

${p.files.map(([what, file]) => `- ${what}: ${file}`).join("\n")}

${refOf(p.key)}

1. Read how to teach me, and follow it.
2. ${p.question ? `I am on question ${p.question}.` : "Ask which question I am on if unclear."} Read that question and any working I supplied. Ask what I have tried only if I have not shown it.
3. ${p.solutions ? "When I send an answer, mark it against the solutions." : "There are no solutions on file, so solve the question yourself before you help me or mark my answer."}
`;

/** AGENTS.md of the study folder, which ChatGPT and Claude Code read by themselves when they work there. */
export const agentsText = (know: string, teach: string) => `# My study folder

The study site writes this file and the AI folder; edits here are lost.

When I ask about a sheet or a past paper:
1. Read \`AI/<course>/<title>.md\`. It has the questions, hints, solutions, my progress and the matching lecture-note results. If I name a question, read only its section ("### Question 3") and the lecture-note results at the end. Do not open the PDFs, my notes or Anki as well.
2. If that file does not exist, read the paper's "Questions" PDF and its "Solutions" PDF if there is one, under \`Problem sheets/<course>\` or \`PPQs/<course>/<title>\`. A past paper's folder has everything about it: also my answers, \`Marking.typ\` (the examiner's report), \`Reflection.typ\`, \`Upsolved.txt\` and, for Haskell, \`Blitz.typ\` (the same paper done in under half the time).
3. For a result that is not listed, search \`AI/<course>/lecture-notes.md\` (one result per line, with its proof). Never read that file whole.

## How to teach me

${teach}
## What I know

${know}`;
