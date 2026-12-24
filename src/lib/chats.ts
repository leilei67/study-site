import "server-only";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, asc, between, desc, eq, inArray, max, ne } from "drizzle-orm";
import { askClaude } from "./claude";
import { allUnits, findProblem, type Problem, type Unit } from "./content";
import { getDb, schema } from "./db";
import { applyTurn, brief, recordResult, similarity, vote, type Result } from "./learner/core";
import { getProfile, updateProfile } from "./learner/store";
import { cardStates } from "./anki-connect";
import { closest, type NoteCard } from "./note-cards";
import { noteCards } from "./notes";
import type { Verdict } from "./schema";
import { getUser } from "./session";
import { contentName, removeStored, saveImage, savePdf, storedPath } from "./storage";
import { cleanTurn, notesBlock, notesFile, statusNote, systemPrompt, turnPrompt, TURN_SCHEMA, type Question } from "./tutor";

const { chats, chatMessages: messages } = schema;
export type ChatMessage = typeof messages.$inferSelect;
export const MAX_FILES = 6;

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

// ---- Questions ----

function unitQuestion(unit: Unit, p: Problem, hintMax: number | null, solutionSeen: boolean): Question {
  return {
    key: p.code, href: `/arch/${p.code}`, title: p.title, where: `Unit ${unit.code}, ${unit.chapterTitle}`,
    course: unit.course, topic: p.sec || unit.chapterTitle,
    statement: `${p.tutor.statement}\n(Maths in this question and its reference material may be in Typst notation. Your own maths must be LaTeX.)`,
    hints: p.tutor.hints.filter((h) => !h.text.startsWith("[diagram]")), idea: p.tutor.key, solution: p.tutor.solution,
    program: p.tutor.program ?? "", hintMax, solutionSeen,
  };
}

export async function getQuestion(key: string): Promise<Question | null> {
  const found = findProblem(key);
  if (!found) return null;
  const db = await getDb(), user = await getUser();
  const { hintViews: h, solutionViews: s } = schema;
  const [[{ pct }], seen] = await Promise.all([
    db.select({ pct: max(h.pct) }).from(h).where(and(eq(h.userId, user.id), eq(h.problem, key), between(h.pct, 1, 100))),
    db.select().from(s).where(and(eq(s.userId, user.id), eq(s.problem, key))),
  ]);
  return unitQuestion(found.unit, found.problem, pct, seen.length > 0);
}

/** Remembers a result for the question's topic; null takes it back. Costs no Claude call. */
export async function rememberResult(key: string, result: Result | null) {
  const q = await getQuestion(key);
  if (!q) return;
  const honest = result === "solved" && (q.hintMax !== null || q.solutionSeen) ? "solved-hints" : result;
  await updateProfile((p) => recordResult(p, { course: q.course, topic: q.topic, source: key, result: honest }, new Date().toISOString()));
}

// ---- Chats ----

export async function getChat(key: string) {
  const user = await getUser();
  const db = await getDb();
  const [chat] = await db.select().from(chats).where(and(eq(chats.userId, user.id), eq(chats.problem, key)));
  if (!chat) return null;
  const rows = await db.select().from(messages).where(and(eq(messages.chatId, chat.id), inArray(messages.role, ["user", "assistant"]))).orderBy(asc(messages.id));
  return { chat, messages: rows };
}

async function openChat(key: string) {
  const user = await getUser();
  const db = await getDb();
  await db.insert(chats).values({ userId: user.id, problem: key }).onConflictDoNothing();
  return (await getChat(key))!;
}

/** Saves my message; returns what is wrong with it, or null. The reply is written by `reply`. */
export async function addMessage(key: string, text: string, files: File[]): Promise<string | null> {
  if (!text && !files.length) return "Write something or attach your working.";
  if (files.length > MAX_FILES) return `Attach at most ${MAX_FILES} files.`;
  if (!await getQuestion(key)) return "This question no longer exists.";
  const { chat, messages: past } = await openChat(key);
  if (chat.job === "running") return "Claude is still answering your last message.";
  const sent = new Map(past.flatMap((m) => m.images.map((f) => [path.basename(f), m.createdAt] as const)));
  const names = await Promise.all(files.map(contentName));
  const again = names.findIndex((n) => sent.has(n));
  if (again >= 0) return `You already sent ${files[again].name} here on ${sent.get(names[again])!.toLocaleDateString("en-GB")}. Claude remembers it, so ask about it in words.`;
  const stored = [];
  try {
    for (const [i, f] of files.entries()) {
      if (names.indexOf(names[i]) === i) stored.push(await (f.type === "application/pdf" ? savePdf : saveImage)(`chat/${chat.id}`, f, names[i]));
    }
  } catch (e) {
    await removeStored(stored);
    if (!past.length) await deleteChats([key]);
    return errorText(e);
  }
  const db = await getDb();
  await db.insert(messages).values({ chatId: chat.id, role: "user", text, images: stored });
  await db.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chat.id));
  return null;
}

/** Marks the reply as being written; false if it already is. */
export async function claimReply(key: string) {
  const user = await getUser();
  const db = await getDb();
  return (await db.update(chats).set({ job: "running", jobError: "" })
    .where(and(eq(chats.userId, user.id), eq(chats.problem, key), ne(chats.job, "running"))).returning()).length > 0;
}

/** Time spent in the chat: breaks longer than half an hour do not count as being stuck. */
function activeMinutes(rows: ChatMessage[]) {
  return rows.slice(1).reduce((sum, m, i) => sum + Math.min(30, (+m.createdAt - +rows[i].createdAt) / 60_000), 0);
}

/** The results closest to what I wrote. */
async function notesFor(cards: NoteCard[], query: string): Promise<string> {
  const chosen = closest(cards, query, 5);
  return notesBlock(chosen, await cardStates(chosen));
}

/** One Claude call: the reply, the marking and what to remember. */
export async function reply(key: string) {
  const db = await getDb();
  const found = await getChat(key), q = await getQuestion(key);
  if (!found) return;
  const { chat, messages: rows } = found;
  const cwd = path.dirname(storedPath(`chat/${chat.id}/x.jpg`)!), notesPath = path.join(cwd, "notes.txt"); // Claude can read only this folder
  try {
    const last = rows.at(-1);
    if (!q || last?.role !== "user") throw new Error("There is no message to answer.");
    const past = rows.slice(0, -1), previous = past.findLast((m) => m.role === "assistant");
    mkdirSync(cwd, { recursive: true });
    const status = statusNote({ userTurns: rows.filter((m) => m.role === "user").length, minutes: activeMinutes(rows), hintMax: q.hintMax, solutionSeen: q.solutionSeen });
    const cards = noteCards(q.course);
    if (cards.length) writeFileSync(notesPath, notesFile(cards));
    const notes = await notesFor(cards, `${last.text} ${q.topic} ${q.statement}`);
    const prompt = turnPrompt({ brief: brief(await getProfile(), q), notes, status, summary: chat.summary, past, text: last.text, files: last.images.map((f) => path.basename(f)) });
    const turn = cleanTurn(await askClaude(prompt, TURN_SCHEMA, cwd,
      { system: systemPrompt(q, cards.length > 0), effort: "medium", model: process.env.TUTOR_MODEL, tools: cards.length ? "Read,Grep" : "Read" }));
    if (!turn.reply) throw new Error("Claude gave no answer.");
    if (!(await getChat(key))) return; // deleted while Claude was writing

    const helped = past.some((m) => m.role === "assistant");
    await db.update(messages).set({ meta: { transcript: turn.transcript } }).where(eq(messages.id, last.id));
    const [answer] = await db.insert(messages).values({ chatId: chat.id, role: "assistant", text: turn.reply, meta: { verdict: turn.verdict } }).returning();
    let approach = "";
    await updateProfile((p) => {
      const next = applyTurn(p, turn, { course: q.course, source: key, key: `m${answer.id}`,
        previousKey: previous ? `m${previous.id}` : "", previousApproach: previous?.meta.approach ?? "" }, new Date().toISOString());
      approach = next.approachId;
      return next.profile;
    });
    await db.update(messages).set({ meta: { verdict: turn.verdict, approach } }).where(eq(messages.id, answer.id));
    await recordVerdict(q, turn.verdict, helped);
    await db.update(chats).set({ job: "idle", summary: turn.summary, updatedAt: new Date() }).where(eq(chats.id, chat.id));
  } catch (e) {
    await db.update(chats).set({ job: "error", jobError: errorText(e) }).where(eq(chats.id, chat.id));
  } finally {
    rmSync(notesPath, { force: true });
  }
}

/** Turns a marking into a result in the learner's memory. */
async function recordVerdict(q: Question, verdict: Verdict, helped: boolean) {
  if (verdict === "none") return;
  const result: Result = verdict !== "correct" ? "partial" : helped || q.hintMax !== null || q.solutionSeen ? "solved-hints" : "solved";
  await rememberResult(q.key, result);
}

/** I say whether an explanation helped. */
export async function voteOn(messageId: number, ok: boolean) {
  const db = await getDb();
  const [m] = await db.select().from(messages).where(eq(messages.id, messageId));
  if (!m?.meta.approach) return;
  const id = m.meta.approach;
  await updateProfile((p) => vote(p, id, `m${m.id}`, ok));
  await db.update(messages).set({ meta: { ...m.meta, helped: ok } }).where(eq(messages.id, m.id));
}

/** Removes chats and their files. What was learned from them stays in the learner's memory. */
export async function deleteChats(keys: string[]) {
  if (!keys.length) return;
  const user = await getUser();
  const db = await getDb();
  const gone = await db.delete(chats).where(and(eq(chats.userId, user.id), inArray(chats.problem, keys))).returning();
  if (!gone.length) return;
  const rows = await db.delete(messages).where(inArray(messages.chatId, gone.map((c) => c.id))).returning();
  await removeStored(rows.flatMap((m) => m.images));
}

// ---- Finding a question again ----

export type ChatInfo = { count: number; verdict: Verdict; updatedAt: Date; job: string };

/** Every chat, by question. */
export async function chatIndex(): Promise<Map<string, ChatInfo>> {
  const user = await getUser();
  const db = await getDb();
  const [list, rows] = await Promise.all([
    db.select().from(chats).where(eq(chats.userId, user.id)).orderBy(desc(chats.updatedAt)),
    db.select({ chatId: messages.chatId, role: messages.role, meta: messages.meta }).from(messages)
      .where(inArray(messages.role, ["user", "assistant"])).orderBy(asc(messages.id)),
  ]);
  return new Map(list.map((c) => {
    const mine = rows.filter((m) => m.chatId === c.id);
    const verdict = mine.findLast((m) => m.meta.verdict && m.meta.verdict !== "none")?.meta.verdict ?? "none";
    return [c.problem, { count: mine.length, verdict, updatedAt: c.updatedAt, job: c.job }];
  }));
}

/** `parent` is the page of its unit. */
export type KnownQuestion = { key: string; href: string; parent: string; title: string; where: string; topic: string; statement: string };

export const allQuestions = (): KnownQuestion[] => allUnits().flatMap((u) => u.problems.map((p) => ({ key: p.code, href: `/arch/${p.code}`, parent: `/unit/${u.code}`,
  title: p.title, where: `Unit ${u.code} · ${u.course}`, topic: p.sec, statement: p.tutor.statement })));

/** Questions containing every word of a short search, or resembling a pasted question. Best match first. */
export function searchQuestions(all: KnownQuestion[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return all.map((q) => {
    const text = `${q.title} ${q.where} ${q.topic} ${q.statement} ${q.key}`.toLowerCase();
    return { q, score: words.length <= 8 && words.every((w) => text.includes(w)) ? 1 : similarity(q.statement, query) };
  }).filter((x) => x.score > 0.4).sort((a, b) => b.score - a.score).slice(0, 30);
}
