import "server-only";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cardStates, forgottenCards } from "./anki-connect";
import { refOf } from "./ai-log";
import { agentsText, chatText, knowText, packText, projectText, teachText, type Pack, type PackQuestion } from "./context-text";
import { allUnits, getUnit, pdfPath, unitPath, type Unit } from "./content";
import { getDb, schema } from "./db";
import type { Folders, HandoutJob } from "./handout-prompt";
import { haskellStarter } from "./haskell-starter";
import { readWork } from "./haskell-work";
import { teachingBrief, transcriptPath } from "./learner/paper-store";
import { getProfile } from "./learner/store";
import { papers, STUDY_DIR, type Paper } from "./library";
import { chatName, sameSheet, sheetNumber } from "./paper-marks";
import { closest, type NoteCard } from "./note-cards";
import { noteCards, noteCourses } from "./notes";
import { safeName } from "./platform";
import { progressFor } from "./progress";
import { getUser } from "./session";
import { notesBlock, notesFile } from "./tutor";

export const unitKey = (code: string) => `unit-${code.toLowerCase()}`;
const NOTES_MAX = 9000;

type Source = { key: string; name: string; title: string; course: string; questions: (PackQuestion & { key: string; about: string })[] };

/** The unit made from a sheet in the study folder. */
export const unitFrom = (sheet: Pick<Paper, "course" | "title">) => allUnits().find((u) => u.course === sheet.course && sameSheet(u.chapterTitle, sheet.title)) ?? null;

/** A unit made from a problem sheet is called after the sheet, any other unit after its code. */
const unitName = (u: Unit) => (sheetNumber(u.chapterTitle) ? chatName(u.course, u.chapterTitle) : `${u.course} ${u.code}`);
const forQuestion = (name: string, label?: string | number) => (label === undefined ? name : `${name} Q${label}`);

/** Adds what the chats on this site said so far and the matching lecture notes. */
async function finish(s: Source): Promise<Pack> {
  const db = await getDb();
  const chats = new Map((await db.select({ problem: schema.chats.problem, summary: schema.chats.summary }).from(schema.chats)).map((c) => [c.problem, c.summary]));
  const cards = noteCards(s.course), chosen = new Set<NoteCard>();
  for (const q of s.questions) for (const c of closest(cards, `${q.about} ${q.statement}`, s.questions.length === 1 ? 6 : 2)) chosen.add(c);
  return { ...s, questions: s.questions.map((q) => ({ ...q, soFar: chats.get(q.key) ?? "" })), notes: notesBlock([...chosen], await cardStates([...chosen]), NOTES_MAX) };
}

async function unitPack(code: string, only?: string): Promise<Pack | null> {
  const unit = getUnit(code);
  if (!unit) return null;
  const solved = (await progressFor(await getUser())).byUnit.get(code)?.solved;
  return finish({
    key: unitKey(code), name: forQuestion(unitName(unit), only && unit.problems.find((p) => p.code === only)?.n), title: `${unit.code} ${unit.chapterTitle}`, course: unit.course,
    questions: unit.problems.filter((p) => !only || p.code === only).map((p) => ({ key: p.code, about: `${p.title} ${p.themes.join(" ")}`, label: String(p.n), topic: `${p.title}, ${p.code}`,
      status: solved?.has(p.code) ? "solved" : "not solved yet", statement: p.tutor.statement, hints: p.tutor.hints.filter((h) => !h.text.startsWith("[diagram]")),
      solution: [p.tutor.key && `Key idea: ${p.tutor.key}`, p.tutor.solution, p.tutor.program].filter(Boolean).join("\n\n"), soFar: "" })),
  });
}

/** The first message for a chat elsewhere about a unit, or about one of its questions. */
export async function chatContext(id: string, question?: string): Promise<string | null> {
  const p = await unitPack(id, question);
  return p?.questions.length ? chatText(await getProfile(), p, await forgottenCards(), teachingBrief(STUDY_DIR,p.course)) : null;
}

/** The file below that this site wrote about a unit: its questions, hints and solutions. */
function writtenFile(course: string, key: string): string | undefined {
  const dir = path.join(path.resolve(STUDY_DIR), "AI", safeName(course));
  const name = existsSync(dir) ? readdirSync(dir).find((f) => f.endsWith(".md") && readFileSync(path.join(dir, f), "utf8").slice(0, 400).includes(`${refOf(key)}\n`)) : undefined;
  return name && path.join(dir, name);
}

/** The first message for a chat that can open files on this computer. `id` is a unit's code or the key of a sheet in the study folder. */
export function projectPrompt(id: string, question?: string): string | null {
  const asUnit = getUnit(id), sheets = papers(["Problem sheets", "PPQs"]);
  const paper = sheets.find((p) => (asUnit ? unitFrom(p)?.code === asUnit.code : p.key === id)), unit = asUnit ?? (paper ? unitFrom(paper) : null);
  const about = asUnit ? { course: asUnit.course, title: asUnit.chapterTitle } : paper;
  if (!about) return null;
  const asked = asUnit?.problems.find((p) => p.code === question);
  if (question !== undefined && !asked) return null;

  const library = path.resolve(STUDY_DIR), file = (role: string) => { const f = paper?.files.find((x) => x.role === role && x.ok); return f && path.join(library, f.path); };
  const solutions = file("Solutions"), arch = unit ? writtenFile(unit.course, unitKey(unit.code)) : undefined;
  const starter = paper?.section === "PPQs" && haskellStarter(library, paper);
  const work = starter && readWork(starter);
  const files: [string, string | null | undefined | false][] = [
    ["Sheet", file("Questions")],
    ["Haskell skeleton (supporting files alongside)", starter && !starter.missing.includes(starter.main) && starter.files[0].path],
    ["My Haskell code", work && work.changed && (work.modules.length > 1 ? work.folder : work.file)],
    ["Handout", unit && pdfPath(unit.code)],
    ["ARCH hints and ARCH solutions, one section for each question", arch],
    ["ARCH walkthroughs with their solutions, under \"examples\"", arch && unit!.examples.length > 0 && unitPath(unit!.code)],
    [starter && starter.year === "2026" ? "Unofficial worked solutions" : "Official solutions", solutions],
    ["My answers", file("My answers")],
    ["My original transcript", paper?.section === "PPQs" && existsSync(transcriptPath(library,paper)) && transcriptPath(library,paper)],
    ["Practice profile", existsSync(path.join(library,"AI","what-i-know.md")) && path.join(library,"AI","what-i-know.md")],
    ["How to teach me", path.join(library, "AI", "how-to-teach-me.md")],
  ];
  return projectText({
    name: forQuestion(asUnit ? unitName(asUnit) : chatName(about.course, about.title), asked?.n), about: `${about.course}, ${about.title}`, key: asUnit ? unitKey(asUnit.code) : paper!.key,
    question: asked ? `${asked.n} (${asked.code})` : "", files: files.filter((f): f is [string, string] => !!f[1]), solutions: !!(solutions || arch),
  });
}

/** What a new handout is made from: the folders, and every sheet in the study folder that has no unit yet. */
export function handoutJobs(): { folders: Folders; jobs: HandoutJob[] } {
  const library = path.resolve(STUDY_DIR);
  const jobs = papers(["Problem sheets"]).filter((p) => !unitFrom(p)).flatMap(({ key, course, title, files }) => {
    const file = (role: string) => { const f = files.find((x) => x.role === role && x.ok); return f && path.join(library, f.path); };
    const questions = file("Questions");
    return questions ? [{ key, course, title, questions, solutions: file("Solutions") }] : [];
  });
  return { folders: { site: process.cwd(), library }, jobs };
}

function put(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

async function write() {
  const dir = path.join(STUDY_DIR, "AI"), p = await getProfile();
  const know = [knowText(p, await forgottenCards()), teachingBrief(STUDY_DIR)].filter(Boolean).join("\n"), teach = teachText(p);
  put(path.join(dir, "what-i-know.md"), know);
  put(path.join(dir, "how-to-teach-me.md"), teach);
  put(path.join(STUDY_DIR, "AGENTS.md"), agentsText(know, teach));
  put(path.join(STUDY_DIR, "CLAUDE.md"), "@AGENTS.md\n");
  for (const course of noteCourses()) put(path.join(dir, course, "lecture-notes.md"), notesFile(noteCards(course)));

  const made = new Set<string>();
  for (const { code } of allUnits()) {
    const unit = await unitPack(code);
    if (!unit?.questions.length) continue;
    const file = path.join(dir, safeName(unit.course), `${safeName(unit.title)}.md`); // the title starts with the unit's code
    made.add(file);
    put(file, packText(unit));
  }
  // Units that were deleted or renamed. Only files this site wrote carry a study-ref line.
  for (const course of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const f of readdirSync(path.join(dir, course.name)).filter((x) => x.endsWith(".md"))) {
      const file = path.join(dir, course.name, f);
      if (!made.has(file) && /^study-ref:/m.test(readFileSync(file, "utf8").slice(0, 400))) rmSync(file);
    }
  }
}

let writing: Promise<void> | null = null, again = false;
/** Brings the study folder's AI files up to date, without holding up whoever asked. Costs no Claude call. */
export function saveContext() {
  if (writing) { again = true; return; }
  writing = new Promise((r) => setTimeout(r, 500)).then(write).catch((e) => console.error("Study folder not updated:", e)).finally(() => {
    writing = null;
    if (again) { again = false; saveContext(); }
  });
}
