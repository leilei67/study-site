import "server-only";
import { execFile } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { matchPaper, parseLink, readExport, readSession, type Known, type Log, type Said, type Source } from "./ai-log";
import { allQuestions } from "./chats";
import { allUnits } from "./content";
import { unitKey } from "./context";
import { getDb, schema } from "./db";
import { SAME, similarity } from "./learner/core";
import { paperHref, papers, type Paper } from "./library";

const { aiChats: t } = schema;
const SAID_MAX = 20_000;
export const NOT_ABOUT = "-";

/** Every sheet and past paper in the study folder, and every unit. `href` is where to open it here. */
export type Place = { key: string; course: string; title: string; section: string; href: string; paper: Paper | null };
export const places = (): Place[] => [
  ...papers(["Problem sheets", "PPQs"]).map((p) => ({ key: p.key, course: p.course, title: p.title, section: p.section, paper: p,
    href: p.section === "PPQs" ? paperHref(p) : `/files?course=${encodeURIComponent(p.course)}` })),
  ...allUnits().map((u) => ({ key: unitKey(u.code), course: u.course, title: `${u.code} ${u.chapterTitle}`, section: "Problem units", href: `/unit/${u.code}`, paper: null })),
];

async function known(): Promise<Known[]> {
  const questions = allQuestions();
  return places().map((p) => ({
    key: p.key, names: p.paper?.files.flatMap((f) => [`${p.course}/${path.basename(f.path)}`, ...(p.section === "PPQs" ? [`${p.course}/${p.title}/`] : []), ...(f.from ? [path.basename(f.from)] : [])]) ?? (p.section === "Problem units" ? [`${p.href.split("/").pop()}.pdf`] : []),
    statements: questions.filter((q) => q.parent === p.href).map((q) => q.statement),
  }));
}

const saidIn = (log: Log) => [...log.files, ...log.messages.filter((m) => m.role === "user").map((m) => m.text)].join("\n\n").slice(0, SAID_MAX);

async function save(log: Log, all: Known[], extra: { file?: string; stamp?: string; messages: Said[] }) {
  const db = await getDb(), said = saidIn(log), paper = matchPaper(said, all, similarity, SAME);
  const row = { title: log.title.slice(0, 200) || "Untitled chat", url: log.url, said, at: new Date(log.at), ...extra };
  await db.insert(t).values({ source: log.source, ext: log.ext, paper, ...row })
    .onConflictDoUpdate({ target: [t.source, t.ext], set: { ...row, paper: sql`CASE WHEN ${t.manual} THEN ${t.paper} ELSE ${paper} END` } });
}

// ---- Chats kept as files on this Mac ----

type SessionFile = { kind: "claude-code" | "chatgpt-app"; id: string; file: string; stamp: string };
const HOME = process.env.AI_HOME || homedir();

function sessionFiles(): SessionFile[] {
  const under = (dir: string, recursive: boolean) => (existsSync(dir) ? readdirSync(dir, { recursive, encoding: "utf8" }).filter((f) => f.endsWith(".jsonl")).map((f) => path.join(dir, f)) : []);
  const claude = path.join(HOME, ".claude", "projects");
  const entry = (kind: SessionFile["kind"], file: string): SessionFile => {
    const s = statSync(file), base = path.basename(file, ".jsonl");
    return { kind, file, stamp: `${s.size}-${s.mtimeMs}`, id: kind === "claude-code" ? base : base.slice(-36) };
  };
  return [
    ...(existsSync(claude) ? readdirSync(claude) : []).flatMap((d) => (statSync(path.join(claude, d)).isDirectory() ? under(path.join(claude, d), false) : [])).map((f) => entry("claude-code", f)),
    ...under(path.join(HOME, ".codex", "sessions"), true).map((f) => entry("chatgpt-app", f)),
  ];
}

const skipped = new Map<string, string>(); // files without a chat of mine in them
let running: Promise<void> | null = null;

async function sync() {
  const db = await getDb();
  const stamps = new Map((await db.select({ file: t.file, stamp: t.stamp }).from(t).where(ne(t.file, ""))).map((r) => [r.file, r.stamp]));
  const changed = sessionFiles().filter((f) => stamps.get(f.file) !== f.stamp && skipped.get(f.file) !== f.stamp);
  if (!changed.length) return;
  const all = await known(), names = new Map<string, string>(); // the ChatGPT app keeps its chats' names in one list
  for (const line of (await readFile(path.join(HOME, ".codex", "session_index.jsonl"), "utf8").catch(() => "")).split("\n")) {
    try { const d = JSON.parse(line); names.set(String(d.id), String(d.thread_name ?? "")); } catch { /* an unfinished line */ }
  }
  for (const f of changed) {
    const log = readSession(f.kind, f.id, await readFile(f.file, "utf8"));
    if (log) await save({ ...log, title: names.get(log.ext) || log.title }, all, { file: f.file, stamp: f.stamp, messages: [] });
    else skipped.set(f.file, f.stamp);
  }
}

/** Picks up new and changed chats from Claude Code and the ChatGPT app. Only files that changed are read. */
export function syncSessions(): Promise<void> {
  running ??= sync().catch((e) => console.error("AI chats not read:", e)).finally(() => { running = null; });
  return running;
}

/** The same, but gives up waiting after a few seconds; false if it is still reading. */
export const syncBriefly = () => Promise.race([syncSessions().then(() => true), new Promise<boolean>((r) => setTimeout(r, 3000, false))]);

// ---- Chats on chatgpt.com and claude.ai ----

/** Saves a link; returns what is wrong with it, or null. */
export async function saveLink(link: string, title: string, paper: string): Promise<string | null> {
  const found = parseLink(link);
  if (!found) return "Paste the link of one chat on chatgpt.com or claude.ai.";
  const db = await getDb(), filed = paper ? { paper, manual: true } : {};
  await db.insert(t).values({ ...found, title: title || "Saved chat", at: new Date(), ...filed })
    .onConflictDoUpdate({ target: [t.source, t.ext], set: { ...filed, ...(title && { title }) } });
  return null;
}

/** Reads a data export (the .zip or its conversations.json); returns how many chats it held. */
export async function importExport(file: File): Promise<number> {
  const bytes = Buffer.from(await file.arrayBuffer());
  let texts = [bytes.toString("utf8")];
  if (bytes.subarray(0, 2).toString("latin1") === "PK") {
    const zip = path.join(tmpdir(), `${randomUUID()}.zip`), run = promisify(execFile);
    try {
      await writeFile(zip, bytes, { mode: 0o600 });
      const names = (await run("unzip", ["-Z1", zip], { maxBuffer: 1e8 })).stdout.split("\n").filter((n) => /(^|\/)conversations(-\d+)?\.json$/.test(n));
      if (!names.length) throw new Error("There is no conversations.json in this file.");
      texts = [];
      for (const n of names) texts.push((await run("unzip", ["-p", zip, n], { maxBuffer: 1e9, encoding: "utf8" })).stdout);
    } finally {
      await rm(zip, { force: true });
    }
  }
  const logs = texts.flatMap(readExport), all = await known();
  for (const log of logs) await save(log, all, { messages: log.messages });
  return logs.length;
}

// ---- Looking at them ----

export type AiChat = { id: number; source: Source; title: string; url: string; paper: string; at: Date };
const fields = { id: t.id, source: t.source, title: t.title, url: t.url, paper: t.paper, at: t.at };

export async function listAiChats(o: { paper?: string; query?: string } = {}): Promise<AiChat[]> {
  const db = await getDb(), words = (o.query ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  return db.select(fields).from(t).where(and(o.paper === undefined ? undefined : eq(t.paper, o.paper),
    ...words.map((w) => sql`position(${w} in lower(${t.title} || ' ' || ${t.said} || ' ' || ${t.messages}::text)) > 0`))).orderBy(desc(t.at));
}

export async function getAiChat(id: number): Promise<{ chat: AiChat; messages: Said[]; resume: string } | null> {
  if (!Number.isInteger(id)) return null;
  const db = await getDb(), [row] = await db.select().from(t).where(eq(t.id, id));
  if (!row) return null;
  if (!row.file) return { chat: row, messages: row.messages, resume: "" };
  const kind = row.source === "claude-code" ? "claude-code" as const : "chatgpt-app" as const;
  const text = await readFile(row.file, "utf8").catch(() => ""), cwd = text.match(/"cwd":\s*("(?:[^"\\]|\\.)*")/)?.[1];
  const shell = (s: string) => `'${s.replace(/'/g, "'\\''")}'`;
  return { chat: row, messages: readSession(kind, row.ext, text)?.messages ?? [],
    resume: kind === "claude-code" && cwd ? `cd ${shell(JSON.parse(cwd))} && claude --resume ${row.ext}` : "" };
}

/** Files a chat under a paper, under nothing (""), or as not being about one ("-"). */
export async function fileChat(id: number, paper: string) {
  const db = await getDb();
  await db.update(t).set({ paper, manual: paper !== "" }).where(eq(t.id, id));
}

/** Tries again to file what is not filed yet, for example after new papers were added. Returns how many it filed. */
export async function matchAgain(): Promise<number> {
  const db = await getDb(), all = await known();
  let filed = 0;
  for (const row of await db.select({ id: t.id, said: t.said }).from(t).where(eq(t.paper, ""))) {
    const paper = matchPaper(row.said, all, similarity, SAME);
    if (paper) { await db.update(t).set({ paper }).where(eq(t.id, row.id)); filed++; }
  }
  return filed;
}

/** Forgets a saved or imported chat here. The chat itself, on its own site, is not touched. */
export async function removeAiChat(id: number) {
  const db = await getDb();
  await db.delete(t).where(and(eq(t.id, id), eq(t.file, "")));
}
