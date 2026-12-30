// Getting a past paper marked by an AI outside this site: the message to paste, and the file it leaves behind. Plain functions.
import { BLITZ_GOAL, chatName, nameChat, type Mark } from "./paper-marks.ts";
import { escape, textToHtml } from "./latex.ts";

/** "2020 01 January Test" -> "2020 January Test": the month number is only there to sort the files. Haskell's files repeat their course, which is always shown beside the name. */
export const fullName = (title: string) => title.replace(/^(\d{4}) (?:\d\d|Haskell) /, "$1 ");

export type MarkingJob = {
  course: string; title: string; total: number | null;
  folder: string; saveTo: string; saveBlitzTo?: string; scriptPath: string; questions: string; skeleton?: string; code?: string; solutions?: string; answers?: string; rules?: string; // absolute paths
  learningGuide?: string;
  noFile?: string; // the system's /dev/null
};

export function markingPrompt(p: MarkingJob): string {
  const reference = p.course === "Haskell" && p.title === "2026 Haskell January Test" && p.solutions;
  const written = !p.code && !p.skeleton && !/haskell/i.test(p.course);
  const transcript = written && p.saveTo.replace(/[^/\\]+$/, "Transcript.typ");
  const compile = (file: string) => `typst compile --features html --format html "${file}" ${p.noFile ?? "/dev/null"}`;
  const files = [
    `Folder with everything about this paper: ${p.folder}`,
    `Paper: ${p.questions}`,
    p.skeleton && `Original Haskell skeleton (supporting files are beside it): ${p.skeleton}`,
    reference ? `Unofficial worked solutions for comparison only. Use the paper for allocations. Check all five modules in src, including Data. Part V is unmarked. See ${reference}` : p.solutions ? `Mark scheme: ${p.solutions}` : "Mark scheme: none. Solve each question yourself first and mark against the marks printed on the paper.",
    p.rules && `Marking rules, read these first: ${p.rules}`,
    `My answers: ${p.code ?? p.answers ?? "attached to this message, or at a path I give you"}. If you cannot find them, ask me before you start.`,
    p.code && p.answers && `Additional written answers: ${p.answers}`,
    !p.code && !p.answers && `Save a copy of my script at: ${p.scriptPath}`,
    `Save the result in: ${p.saveTo}`,
    transcript && `Save a Typst transcript of my original working at: ${transcript}`,
    p.saveBlitzTo && `Only if I say that this was a blitz (${BLITZ_GOAL}% of the marks in under half the time): mark the answers I attach, if I attach any, and use ${p.saveBlitzTo} as the result file in every step below. Leave the other result file alone.`,
  ];
  return `${nameChat(chatName(p.course, p.title))}

Mark my answers to a past paper: ${p.course}, ${fullName(p.title)}${p.total ? `, out of ${p.total}` : ""}.

${files.filter(Boolean).map((f) => `- ${f}`).join("\n")}

I have finished this paper. Give full corrections${p.solutions ? " and quote the solutions as needed" : ""}. Where this folder's instructions say otherwise, follow this message.

1. Locate my answers first.${!p.code && !p.answers ? " Check the script path above too, in case I added it after copying this prompt." : ""} Read the whole paper, ${reference ? "the unofficial worked solutions" : p.solutions ? "the whole mark scheme" : "every mark it prints"} and ${p.code ? "my saved Haskell code, including any local modules it uses. Compare it with the original starter files and mark only my work. Read any additional written answers too" : "every page of my answers"}. Inspect handwriting, diagrams and garbled text as images. Match each part to my working, including continuations. If a page seems missing or a reading affects credit, ask me about the exact gap before finalising. Give 0 for a part I left out. Never count missing evidence as a blank answer.
2. Mark every part like a strict but fair Imperial examiner. ${p.solutions && !reference ? "Use the scheme's allocations. Check the reasoning independently and show why any scheme error needs correcting." : "Use the paper's allocations."} Where the allocation leaves a part unsplit, state your own split and what earns each mark. Accept any valid method and equivalent notation. Award what my working establishes. Separate method, justification and accuracy where applicable. Penalise a slip once, credit correct follow-through and identify any independent later errors. Keep later upsolving separate from the original score, and do not let an earlier report, reflection, upsolved mark or blitz in the folder influence it.
3. ${p.code ? "Leave my work folder and the original files unchanged. Use a temporary copy for testing." : p.answers ? "The site already has my script. Keep that file unchanged." : "Save my script at the script path above. Copy a supplied PDF unchanged, or combine my photos into one upright PDF in question order. Preserve all working, check every page and never overwrite an existing script. If the attachment cannot be saved, " + (transcript ? "say so, rely on the transcript in step 6" : "tell me I can use Add my script on the paper page") + " and continue marking any readable pages."}
4. Write a detailed examiner's report as a Typst file, with Typst markup and maths and no LaTeX or Markdown. Save it as the result file, replacing an earlier report of that name. Only update the files requested in this prompt, all in this paper's folder. Give me the same report here, formatted for this chat. Use this Typst structure:

Mark: <my marks>/${p.total ?? "<total>"}

- <what went well, with specific examples>
- <the most important improvement and why>

= Mark breakdown

#table(
  columns: 4,
  table.header[Part][Awarded][Available][Examiner's comment],
  [<part>], [<score>], [<maximum>], [<reason for the mark, even for full credit>],
  [*Total*], [*<score>*], [*<maximum>*], [<percentage>],
)

= Where you lost marks

== <part> — <score>/<maximum> ${p.code ? "<function name>" : "[p. 1]"}

#quote(block: true)[<first incorrect line from my script>]

<State which steps earned credit and how many marks each error cost. Explain why the first wrong step fails. From my last correct line, show the shortest complete repair in my notation where possible. Explain how to spot that move next time.>

= What to practise next

- <a short exercise targeting the most costly missed decision and how to check it independently>

Include every part in the table in order. Repeat the deduction section for each part that lost marks. ${p.code ? "Identify the Haskell function and file for each deduction." : "Use the actual script page number in [p. 1], omitting the reference if unknown."} For an omission or a missing justification, describe the gap and omit the quote. Separate optional advice from deductions. For full marks, replace the deductions section with a worked example of a strong step and suggest a harder application. Flag any scheme errors and your own mark splits. Replace every <placeholder>. Write maths like $abs(a_n - L) < epsilon$, or with spaces inside the dollars to display it: $ sum_(i=1)^n a_i $. Put code in \`backticks\`, and a backslash before a literal $, #, *, _, @ or < in prose. Use only text, lists, quotes, tables and maths, without images, packages or page settings.
5. Compile the file and fix every error: ${compile(p.saveTo)}. Then read it back. Sum the part rows once, excluding subtotals. Check both columns${p.total ? `, that the marks available add up to ${p.total},` : ""} and that the deductions, percentage, total row, opening mark and chat all agree.
6. Experimental AI dashboard. ${p.saveBlitzTo ? "Skip this step for a blitz. " : ""}Finalise my original mark before consulting any learning history. Follow ${p.learningGuide ?? "skills/learning.md"} and respect any no-spoilers request.${transcript ? `
- Transcribe every readable part of my original script in Transcript.typ using Typst maths. Include correct answers, mistakes, crossed-out work and incomplete attempts in my notation and order. Keep corrections and upsolves separate. Never reconstruct missing work from the report or solutions.
- Use headings like == 1(b)(ii) [p. 3] with the actual script page and the same part labels as Learning.json. Label continuations separately. Describe diagrams and flag uncertain readings in brackets.
- Preserve an existing transcript unless fixing verified transcription errors. Check it against every submitted page, including readable attachments even if the PDF could not be saved. Run ${compile(transcript)} and fix any Typst errors. Save the transcript locally without repeating it in chat.` : ""}
- Record strengths, mistakes and follow-ups in Learning.json in the paper folder. Preserve existing reviews and check the original scores against the report.
`;
}

const MARK_LINE = /^[\s#=*_>-]*mark[\s*_]*:[\s*_]*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?).*$/im;

/** The result file: a line "Mark: 31/40", and everything else is the feedback. */
export function readMarking(text: string): { mark: Mark | null; feedback: string } {
  const m = text.match(MARK_LINE), score = Number(m?.[1]), total = Number(m?.[2]);
  return { mark: m && total > 0 && score <= total ? { score, total } : null, feedback: (m ? text.replace(m[0], "\n") : text).trim() };
}

/** The same file with another mark, or without one. Empty when there is nothing left to keep. */
export function withMark(text: string, mark: Mark | null): string {
  const parts = [mark && `Mark: ${mark.score}/${mark.total}`, readMarking(text).feedback].filter(Boolean);
  return parts.length ? `${parts.join("\n\n")}\n` : "";
}

/** One line of feedback. Code is taken out first, because Haskell's $ is not maths. */
const inline = (s: string) => s.split(/(`[^`]+`)/).map((part, i) => (i % 2 ? `<code>${escape(part.slice(1, -1))}</code>`
  : textToHtml(part).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"))).join("");

// Pipes in an absolute value or a code sample belong to the cell.
function cells(line: string) {
  const parts = [""];
  for (const token of line.trim().slice(1, -1).match(/\$[^$]+\$|`[^`]+`|\\\||[^$`|\\]+|./g) ?? []) {
    if (token === "|") parts.push("");
    else parts[parts.length - 1] += token === "\\|" ? "|" : token;
  }
  return parts.map((part) => part.trim());
}

/** "[p. 2]" in a heading opens that page of my saved script. Only the site's own script URL can become a link. */
export const scriptLinks = (heading: string, script?: string) => (script?.startsWith("/files/open/") ? heading.replace(/\[p\.\s*([1-9]\d*)\]/g,
  (_, n) => '<a class="script-page" target="_blank" rel="noopener" href="' + escape(script).replace(/"/g,"&quot;") + '#page=' + n + '">Script p. ' + n + '</a>') : heading);

/** Render the small Markdown subset, with LaTeX, of reports from before 24 December 2026. Newer ones are Typst: typstHtml in typst.ts. */
export function feedbackHtml(text: string, script?: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  const point = /^\s*(?:[-*•]|\d+[.)])\s+(.*)/;
  const row = /^\s*\|.*\|\s*$/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (row.test(line) && row.test(lines[i+1] ?? "") && cells(lines[i+1]).every(c => /^:?-+:?$/.test(c))) {
      const header = cells(line).map(c => '<th scope="col">' + inline(c) + '</th>').join("");
      html.push('<div class="table-scroll"><table class="t"><thead><tr>' + header + '</tr></thead><tbody>');
      i++;
      while (row.test(lines[i+1] ?? "")) {
        const [part, ...rest] = cells(lines[++i]);
        html.push('<tr><th scope="row">' + inline(part) + '</th>' + rest.map(c => "<td>" + inline(c) + "</td>").join("") + "</tr>");
      }
      html.push("</tbody></table></div>");
    } else if (point.test(line)) {
      let body = line.replace(point, "$1");
      while (/^\s+\S/.test(lines[i+1] ?? "") && !point.test(lines[i+1])) body += " " + lines[++i].trim();
      html.push("<li>" + inline(body) + "</li>");
    } else if (/^#+\s/.test(line)) {
      const tag = line.startsWith("###") ? "h4" : "h3";
      const heading = inline(line.replace(/^#+\s+/, ""));
      html.push("<" + tag + ">" + scriptLinks(heading, script) + "</" + tag + ">");
    } else if (line.startsWith(">")) {
      html.push("<blockquote>" + inline(line.slice(1).trim()) + "</blockquote>");
    } else {
      let body = line;
      if (line.startsWith("$$") && !line.slice(2).includes("$$")) {
        while (i+1 < lines.length && !body.slice(2).includes("$$")) body += " " + lines[++i].trim();
      }
      html.push("<p>" + inline(body) + "</p>");
    }
  }
  return html.join("").replace(/(?:<li>.*?<\/li>)+/g, list => "<ul>" + list + "</ul>");
}
