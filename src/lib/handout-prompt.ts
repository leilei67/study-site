// The message that gets a new handout made by an AI that can open files on this computer. The rules for handouts are in skills/uni-handouts, not here.
import { chatName, nameChat } from "./paper-marks.ts";

export type Folders = { site: string; library: string }; // absolute paths
export type HandoutJob = { key: string; course: string; title: string; questions: string; solutions?: string };

/** Without a job, the sheet is one I attach. */
export function handoutPrompt({ site, library }: Folders, job?: HandoutJob): string {
  const files = job ? [
    `Sheet: ${job.questions}`,
    `Official solutions: ${job.solutions ?? "none. Solve every question yourself and check each solution"}`,
    `Lecture notes: ${library}/Notes/${job.course}`,
  ] : [
    "Sheet: attached to this message, or at a path I give you. If you cannot find it, or cannot tell its course or number, ask me before you start",
    `Save a copy of it as: ${library}/Problem sheets/<course>/Sheet <number> - Questions.pdf, and its solutions, if I have them, as "Sheet <number> - Solutions.pdf" beside it`,
    `Lecture notes: ${library}/Notes/<course>`,
  ];
  const course = job?.course ?? "<course>", title = job?.title ?? "Sheet <number>";
  return `${job ? nameChat(`${chatName(job.course, job.title)} handout`) : nameChat("<course> PS<number> handout")}

Make a handout from ${job ? `${job.course}, ${job.title}` : "a problem sheet"}, and add it to my study site as a problem unit. These are the files:

${files.map((f) => `- ${f}`).join("\n")}
- Study site, the folder to work in: ${site}

1. In the study site, read skills/uni-handouts/SKILL.md, then FEEDBACK.md and ARCH.md beside it. They are my rules for every handout, so follow all of them.
2. Keep every question and subpart of the sheet, in its order and with its numbering. Add supplementary problems only for skills in the lecture notes that the sheet leaves unpractised.
3. Make all of it: the PDF with Evan Chen's evan.sty, the unit with a hint ladder, key idea and full solution for every problem, and the marking guide. Set the unit's course to "${course}" and start its chapterTitle with "${title} · ", so that the site links the unit to the sheet.
4. Do every check in the skill. Then send me the unit's link (http://localhost:3100/unit/<CODE>), the paths of the PDF and the marking guide, and which problems you added and why.
`;
}
