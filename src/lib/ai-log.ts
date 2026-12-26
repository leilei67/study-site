// Reads chats with ChatGPT and Claude, wherever they were held. Pure functions, no files or database here.

export type Source = "chatgpt" | "claude" | "claude-code" | "chatgpt-app";
export const SOURCE_LABEL: Record<Source, string> = { chatgpt: "ChatGPT", claude: "Claude", "claude-code": "Claude Code", "chatgpt-app": "ChatGPT app" };
export type Said = { role: "user" | "assistant"; text: string };
export type Log = { source: Source; ext: string; title: string; url: string; at: string; messages: Said[]; files: string[] };

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const when = (v: unknown) => { const d = new Date(typeof v === "number" ? v * 1000 : str(v)); return isNaN(+d) ? new Date(0).toISOString() : d.toISOString(); };

/** "Sheet 5 - Solutions.pdf" -> its title and what the file is. */
export function splitName(file: string): { title: string; role: string; ext: string } {
  const ext = file.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? "", base = ext ? file.slice(0, -ext.length - 1) : file;
  const m = base.match(/^(.+) - (Questions|Solutions|My answers)$/i);
  return { title: m ? m[1] : base, role: m ? m[2] : "Questions", ext };
}

/** A link to a chat on chatgpt.com or claude.ai. */
export function parseLink(link: string): { source: Source; ext: string; url: string } | null {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, ""), id = u.pathname.match(/\/(?:c|chat|share)\/([a-z0-9-]{8,})/i)?.[1];
  const source = host === "chatgpt.com" || host === "chat.openai.com" ? "chatgpt" as const : host === "claude.ai" ? "claude" as const : null;
  return u.protocol === "https:" && source && id ? { source, ext: id, url: u.origin + u.pathname } : null;
}

function fromChatGPT(c: Raw): Log {
  const map = obj(c.mapping), path: Raw[] = [], seen = new Set<string>();
  for (let id = str(c.current_node); id && map[id] && !seen.has(id); id = str(obj(map[id]).parent)) { seen.add(id); path.unshift(obj(obj(map[id]).message)); }
  const files: string[] = [], messages: Said[] = [];
  for (const m of path) {
    const role = str(obj(m.author).role), parts = obj(m.content).parts;
    if ((role !== "user" && role !== "assistant") || obj(m.metadata).is_visually_hidden_from_conversation) continue;
    files.push(...arr(obj(m.metadata).attachments).map((a) => str(a.name)));
    const text = (Array.isArray(parts) ? parts : []).filter((x) => typeof x === "string").join("\n").trim();
    if (text) messages.push({ role, text });
  }
  const ext = str(c.conversation_id) || str(c.id);
  return { source: "chatgpt", ext, title: str(c.title), url: `https://chatgpt.com/c/${ext}`, at: when(c.update_time ?? c.create_time), messages, files };
}

function fromClaude(c: Raw): Log {
  const files: string[] = [], messages: Said[] = [];
  for (const m of arr(c.chat_messages)) {
    files.push(...[...arr(m.attachments), ...arr(m.files)].map((f) => str(f.file_name)));
    const text = (str(m.text) || arr(m.content).map((x) => str(x.text)).filter(Boolean).join("\n")).trim();
    // A long paste is kept as an attachment, and that is how the study site's context arrives.
    const pasted = arr(m.attachments).map((a) => str(a.extracted_content)).join("\n").match(REF)?.[0] ?? "";
    if (text || pasted) messages.push({ role: m.sender === "human" ? "user" : "assistant", text: [text, pasted].filter(Boolean).join("\n") });
  }
  return { source: "claude", ext: str(c.uuid), title: str(c.name), url: `https://claude.ai/chat/${str(c.uuid)}`, at: when(c.updated_at ?? c.created_at), messages, files };
}

/** conversations.json from the data export of ChatGPT or Claude. */
export function readExport(json: string): Log[] {
  let list: unknown;
  try { list = JSON.parse(json); } catch { throw new Error("This is not a conversations.json file."); }
  if (!Array.isArray(list)) throw new Error("This is not a conversations.json file.");
  return list.map(obj).flatMap((c) => (c.mapping ? [fromChatGPT(c)] : c.chat_messages ? [fromClaude(c)] : [])).filter((l) => l.ext && l.messages.length);
}

const WRAPPER = /<(ide_opened_file|ide_selection|system-reminder|environment_context|command-[a-z]+|local-command-[a-z]+)\b[^>]*>[\s\S]*?<\/\1>/g;
const clean = (s: string) => s.replace(WRAPPER, "").trim();
const textOf = (content: unknown) => (typeof content === "string" ? content : arr(content).filter((x) => /^(text|input_text|output_text)$/.test(str(x.type))).map((x) => str(x.text)).join("\n"));

/** One session file of Claude Code (~/.claude/projects) or of the ChatGPT desktop app (~/.codex/sessions). Null if I said nothing in it. */
export function readSession(kind: "claude-code" | "chatgpt-app", id: string, jsonl: string): Log | null {
  const messages: Said[] = [], files: string[] = [];
  let title = "", at = "", start = 0;
  while (start < jsonl.length) {
    const nl = jsonl.indexOf("\n", start), end = nl < 0 ? jsonl.length : nl, line = jsonl.slice(start, end);
    start = end + 1;
    // Most of a file is tool output: skip those lines before parsing.
    if (kind === "claude-code" ? !/"(?:text|content)":"|-title"/.test(line) || line.includes('"tool_use_id"') : !/"type":\s*"(?:message|session_meta)"/.test(line)) continue;
    let d: Raw;
    try { d = obj(JSON.parse(line)); } catch { continue; }
    let role = "", text = "";
    if (kind === "claude-code") {
      if (d.type === "ai-title" || d.type === "custom-title") title = str(d.customTitle) || str(d.aiTitle) || title;
      if (d.isMeta || d.isSidechain || d.isCompactSummary || // the last is a summary Claude wrote, not me
         (d.type !== "user" && d.type !== "assistant")) continue;
      role = str(d.type); text = clean(textOf(obj(d.message).content));
    } else {
      const p = obj(d.payload);
      if (d.type === "session_meta" && p.parent_thread_id) return null; // a helper the app started, not my chat
      if (p.type !== "message") continue;
      role = str(p.role); text = clean(textOf(p.content));
      if (text.startsWith("# AGENTS.md instructions")) continue;
      const attached = text.match(/^# Files mentioned by the user:([\s\S]*?)\n## My request[^\n]*\n/);
      if (attached) {
        files.push(...[...attached[1].matchAll(/^## (.+?): (?:\/|[a-z]:[\\/])/gim)].map((m) => m[1]));
        text = text.slice(attached[0].length).trim() || "(files only)";
      }
    }
    if (!text || (role !== "user" && role !== "assistant")) continue;
    at = str(d.timestamp) || at;
    messages.push({ role, text });
  }
  const first = messages.find((m) => m.role === "user");
  if (!first) return null;
  return { source: kind, ext: id, title: title || first.text.replace(/\s+/g, " ").slice(0, 80), url: "", at: when(at), messages, files };
}

// ---- Which sheet or paper a chat is about ----

export type Known = { key: string; names: string[]; statements: string[] };
export const refOf = (key: string) => `study-ref:${key}`;
const REF = /study-ref:([a-z0-9-]{6,40})/;

/** The one paper a chat is about, or "" when none or several fit. `alike` compares two texts, from 0 to 1. */
export function matchPaper(said: string, known: Known[], alike: (a: string, b: string) => number, same: number): string {
  const only = (keys: string[]) => { const s = [...new Set(keys)]; return s.length === 1 ? s[0] : ""; };
  const refs = [...said.matchAll(new RegExp(REF, "g"))].map((m) => m[1]).filter((k) => known.some((p) => p.key === k));
  if (refs.length) return only(refs);
  const low = said.toLowerCase().replace(/\\/g, "/"); // Windows paths too
  const named = known.filter((p) => p.names.some((n) => {
    for (let i = low.indexOf(n.toLowerCase()); i >= 0; i = low.indexOf(n.toLowerCase(), i + 1)) if (i === 0 || /[\s/"'`(]/.test(low[i - 1])) return true;
    return false;
  }));
  if (named.length) return only(named.map((p) => p.key));
  const pieces = said.split(/\n{2,}/).filter((x) => x.length > 60 && x.length < 4000).slice(0, 40);
  return only(known.filter((p) => p.statements.some((s) => pieces.some((x) => alike(s, x) > same))).map((p) => p.key));
}
