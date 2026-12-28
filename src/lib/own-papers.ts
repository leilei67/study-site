// Past papers that did not come from the sheets website: from another school, an exam board or a friend.
// Works out what a PDF is from the name it was downloaded with. A guess can be changed before the paper is added. Plain functions, for the page, the action and the tests.
import { splitName } from "./ai-log.ts";

export const KINDS = ["Questions", "Solutions"] as const;
export type Kind = (typeof KINDS)[number];
export type Guess = { course: string; title: string; kind: Kind | "" }; // "" is a file to leave out

/** Whether a paper can have these names. They become the names of folders. */
export const goodNames = (course: string, title: string) => /^[A-Za-z][\w &'-]{0,59}$/.test(course) && /^\w[\w ().,&'-]{0,99}$/.test(title);

// The codes that exam boards put in the names of their files.
const SUBJECTS: Record<string, string> = {
  "Maths": "9MA0 8MA0 1MA1 7357 7356 8300 H240 H230 9709 0580", "Further Maths": "9FM0 8FM0 7367 7366 H245 H235 9231", "Additional Maths": "0606",
  "Physics": "9PH0 8PH0 7408 7407 H556 9702 0625", "Chemistry": "9CH0 8CH0 7405 7404 H432 9701 0620", "Biology": "7402 7401 H420 9700 0610",
  "Computer Science": "7517 7516 H446 9618 0478", "Economics": "9EC0 7136 H460 9708 0455",
};
const CODES = new Map(Object.entries(SUBJECTS).flatMap(([course, codes]) => codes.split(" ").map((code) => [code, course])));
const EXAMS = /\b(?:STEP|TMUA|ENGAA|NSAA|ESAT|MAT|BMAT|PAT|JMC|IMC|SMC|BMO)\b/;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH = /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|tember|ember|ober)?(?: ?(\d\d))?\b/i;

const SOLUTIONS = /\b(?:ms|rms|mark ?schemes?|(?:worked )?(?:solutions?|answers?)(?: and investigations)?(?: keys?)?|answer keys?)\b/i;
const NEITHER = /\b(?:er|gt|answer ?booklets?|examiners? reports?|grade (?:boundaries|thresholds)|inserts?|formula (?:book|sheet)s?)\b/i;
const NOISE = /\b(?:qp|que|question ?paper|questions?|pdf(?: \d)?|compressed|copy|edexcel|pearson|aqa|ocr|cie|caie|cambridge|ukmt|al|as|a ?levels?|gcse|igcse|v\d(?:\.\d+)?|0s\d)\b/gi;

/** "9618_w24_qp_13.pdf" -> Computer Science, "2024 November Paper 13", Questions. */
export function guessPaper(file: string): Guess {
  const named = splitName(file.replace(/ with Comments(?=\.pdf$)/i, ""));
  // Named the way the library names them, perhaps with the course in front: "Analysis - 2025 05 May Exam - Questions.pdf".
  if (/ - (?:Questions|Solutions)\.pdf$/i.test(file.replace(/ with Comments(?=\.pdf$)/i, ""))) {
    const m = named.title.match(/^([A-Za-z][\w &']*) - (.+)$/);
    return { course: m?.[1] ?? "", title: m?.[2] ?? named.title, kind: /solutions/i.test(named.role) ? "Solutions" : "Questions" };
  }
  let s = file.replace(/\.pdf$/i, "").replace(/\(\d\)/g, " ").replace(/[_+()\u2013-]/g, " ").replace(/\s+/g, " ").trim();
  const take = (what: RegExp) => { const m = s.match(what); if (m) s = s.replace(what, " ").replace(/\s+/g, " ").trim(); return m; };

  // Cambridge: subject, series, paper.
  const cie = s.match(/^(\d{4}) ([msw])(\d\d) ([a-z]{2})(?: (\d{1,2}))?$/i);
  if (cie) {
    const kind = { qp: "Questions", ms: "Solutions" }[cie[4].toLowerCase()] as Kind | undefined;
    return { course: CODES.get(cie[1]) ?? "", title: [`20${cie[3]}`, { m: "March", s: "June", w: "November" }[cie[2].toLowerCase()], cie[5] && `Paper ${cie[5]}`].filter(Boolean).join(" "), kind: kind ?? "" };
  }

  const kind = NEITHER.test(s) ? "" as const : SOLUTIONS.test(s) ? "Solutions" as const : "Questions" as const;
  take(NEITHER); take(SOLUTIONS);
  let course = "", paper = "", year = "", month = "";
  const date = take(/\b(20\d\d)(0[1-9]|1[0-2])[0-3]\d\b/); // Edexcel gives the day, and a mark scheme's day is weeks later
  if (date) { year = date[1]; month = Number(date[2]) < 5 ? "January" : Number(date[2]) < 9 ? "June" : "November"; }
  for (const m of s.matchAll(/\b([0-9A-Z]{4})(?: ?(\d[A-Z0-9]{0,2}))?\b/gi)) {
    const code = m[1].toUpperCase();
    if (!CODES.has(code)) continue;
    course = CODES.get(code)!;
    paper = m[2]?.toUpperCase().replace(/^0/, "") ?? "";
    s = (/^\d{4} $/.test(s.slice(0, m.index)) ? "" : s.slice(0, m.index)) + " " + s.slice(m.index + m[0].length); // "2406 9FM0": the date again
    break;
  }
  const exam = s.match(EXAMS)?.[0];
  if (exam && !course) { course = exam; if (!new RegExp(`${exam} ?\\d\\b`).test(s)) take(EXAMS); } // "STEP 2" is the name of a paper
  year ||= take(/\b(?:19|20)\d\d\b/)?.[0] ?? "";
  const m = month ? null : take(MONTH);
  if (m) { month = MONTHS.find((full) => full.toLowerCase().startsWith(m[1].slice(0, 3).toLowerCase()))!; if (m[2]) year ||= `20${m[2]}`; }

  let rest = s.replace(NOISE, " ").replace(/\s+([,.])/g, "$1").replace(/[^\w .,&']/g, " ").replace(/\s+/g, " ").replace(/^[ .,]+|[ .,]+$/g, "").replace(/\bpaper (?=\d)/gi, "Paper ");
  if (/^paper$/i.test(rest)) rest = "";
  const title = [year, month, rest || (paper && `Paper ${paper}`)].filter(Boolean).join(" ").slice(0, 100).trim();
  return { course, title: title || "Paper", kind };
}

/** The guesses for a pile of files. A second copy of a file is left out. Another file that would get the same name gets a number. */
export function guessPapers(files: { name: string; size: number }[]): Guess[] {
  const seen = new Map<string, number[]>(); // the sizes of the files with this name
  return files.map(({ name, size }) => {
    const guess = guessPaper(name), id = `${guess.course}/${guess.title}/${guess.kind}`.toLowerCase(), sizes = seen.get(id) ?? [];
    if (sizes.includes(size)) return { ...guess, kind: "" };
    seen.set(id, [...sizes, size]);
    return sizes.length ? { ...guess, title: `${guess.title} (${sizes.length + 1})` } : guess;
  });
}
