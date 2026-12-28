import assert from "node:assert/strict";
import test from "node:test";
import { matchPaper, parseLink, readExport, readSession, splitName } from "../src/lib/ai-log.ts";
import { similarity } from "../src/lib/learner/core.ts";
import { agentsText, chatText, knowText, projectText, teachText } from "../src/lib/context-text.ts";
import { applyTurn, emptyProfile, recordResult } from "../src/lib/learner/core.ts";

const lines = (...xs) => xs.map((x) => JSON.stringify(x)).join("\n");

test("file names give the title and what the file is", () => {
  assert.deepEqual(splitName("Sheet 5 - Solutions.pdf"), { title: "Sheet 5", role: "Solutions", ext: "pdf" });
  assert.deepEqual(splitName("2025 05 May Exam - Questions.pdf"), { title: "2025 05 May Exam", role: "Questions", ext: "pdf" });
  assert.deepEqual(splitName("My lecture 4.typ"), { title: "My lecture 4", role: "Questions", ext: "typ" });
});

test("only links to one chat on ChatGPT or Claude are taken", () => {
  assert.deepEqual(parseLink(" https://chatgpt.com/g/g-abc/c/67aa1234-0000-8000-9000-aabbccddeeff?x=1 "),
    { source: "chatgpt", ext: "67aa1234-0000-8000-9000-aabbccddeeff", url: "https://chatgpt.com/g/g-abc/c/67aa1234-0000-8000-9000-aabbccddeeff" });
  assert.equal(parseLink("https://claude.ai/chat/0f0f0f0f-1111-2222-3333-444444444444").source, "claude");
  for (const bad of ["https://chatgpt.com/", "https://evil.com/c/67aa1234-0000", "javascript:alert(1)", "http://claude.ai/chat/0f0f0f0f-1111", ""]) assert.equal(parseLink(bad), null);
});

test("a ChatGPT export is read along the current branch", () => {
  const node = (id, parent, role, text, extra = {}) => [id, { id, parent, message: { author: { role }, content: { content_type: "text", parts: [text] }, metadata: extra } }];
  const [log] = readExport(JSON.stringify([{ title: "Sheet help", conversation_id: "c-1", update_time: 1797000000, current_node: "d", mapping: Object.fromEntries([
    node("a", null, "system", "hidden"), node("b", "a", "user", "help", { attachments: [{ name: "Sheet6.pdf" }] }), node("x", "b", "assistant", "old answer"), node("d", "b", "assistant", "new answer")]) }]));
  assert.deepEqual(log.messages, [{ role: "user", text: "help" }, { role: "assistant", text: "new answer" }]);
  assert.deepEqual([log.url, log.files, log.at.slice(0, 4)], ["https://chatgpt.com/c/c-1", ["Sheet6.pdf"], "2026"]);
});

test("a Claude export is read, and other files are refused", () => {
  const [log] = readExport(JSON.stringify([{ uuid: "u1", name: "IVT", updated_at: "2026-12-01T10:00:00Z", chat_messages: [
    { sender: "human", text: "", attachments: [{ file_name: "paste.txt", extracted_content: "# Sheet\nstudy-ref:abcdef0123" }] }, { sender: "assistant", content: [{ type: "text", text: "Hi" }] }] }, { uuid: "empty", chat_messages: [] }]));
  assert.deepEqual(log.messages, [{ role: "user", text: "study-ref:abcdef0123" }, { role: "assistant", text: "Hi" }]);
  assert.throws(() => readExport("{}"), /conversations\.json/);
});

test("session files keep what was said and drop tool output and helpers", () => {
  const user = (content, more = {}) => ({ type: "user", timestamp: "2026-12-01T10:00:00Z", message: { role: "user", content }, ...more });
  const log = readSession("claude-code", "s1", lines(user("<ide_opened_file>x</ide_opened_file> do Sheet6.pdf"), user([{ type: "tool_result", tool_use_id: "t", content: "secret" }]),
    user("meta", { isMeta: true }), user("summary of A07.pdf", { isCompactSummary: true }), { type: "assistant", message: { content: [{ type: "tool_use", id: "t" }, { type: "text", text: "Done" }] } }, { type: "ai-title", aiTitle: "Sheet 6" }));
  assert.deepEqual([log.title, log.messages], ["Sheet 6", [{ role: "user", text: "do Sheet6.pdf" }, { role: "assistant", text: "Done" }]]);
  const meta = (p) => ({ type: "session_meta", payload: { type: null, ...p } }), msg = (role, type, text) => ({ type: "response_item", timestamp: "2026-12-01T10:00:00Z", payload: { type: "message", role, content: [{ type, text }] } });
  assert.deepEqual(readSession("chatgpt-app", "s2", lines(meta({ id: "s2" }), msg("developer", "input_text", "rules"), msg("user", "input_text", "how to do b)"), msg("assistant", "output_text", "Try"))).messages.length, 2);
  assert.equal(readSession("chatgpt-app", "s3", lines(meta({ parent_thread_id: "s2" }), msg("user", "input_text", "judge"))), null);
  const sent = readSession("chatgpt-app", "s5", lines(msg("user", "input_text", "\n# Files mentioned by the user:\n\n## Sheet6.pdf: /Users/me/Sheet6.pdf\n\n## My request:\nhelp with 2\n")));
  assert.deepEqual([sent.title, sent.files], ["help with 2", ["Sheet6.pdf"]]);
  assert.equal(readSession("claude-code", "s4", ""), null);
});

test("a chat is filed by reference, file name or question, and never by a guess", () => {
  const q = "Let f be continuous on [0,1] with f(0)=f(1). Prove that there is c with f(c)=f(c+1/2) and explain.";
  const known = [{ key: "aaaaaaaa", names: ["Sheet6.pdf"], statements: [q] }, { key: "bbbbbbbb", names: ["Problem Sheet6.pdf"], statements: ["Something about matrices and determinants entirely"] }];
  const match = (s) => matchPaper(s, known, similarity, 0.7);
  assert.equal(match("study-ref:bbbbbbbb and also Sheet6.pdf"), "bbbbbbbb");
  assert.equal(match('see @"/Users/me/Downloads/Sheet6.pdf"'), "aaaaaaaa");
  assert.equal(match("MySheet6.pdf"), "");
  assert.equal(match(`help\n\n${q}`), "aaaaaaaa");
  assert.equal(match("study-ref:aaaaaaaa study-ref:bbbbbbbb"), "");
  assert.equal(match("hello"), "");
});

const pack = { key: "abcdef0123", name: "Analysis PS5", title: "Sheet 5", course: "Analysis", notes: "[[Thm 5.36]] IVT",
  questions: [{ label: "1", topic: "IVT", status: "working on it", statement: "Prove it.", hints: [{ pct: 20, text: "Look at g" }], solution: "SECRET", soFar: "" }] };

test("the context holds everything", () => {
  let p = recordResult(emptyProfile("Me", "First-year"), { course: "Analysis", topic: "IVT", source: "1", result: "partial" }, "2026-12-01T00:00:00Z");
  p = applyTurn(p, { approach: { id: "", text: "" }, previous: "unclear", gaps: [{ topic: "IVT", text: "Forgets continuity" }], closed: [] }, { course: "Analysis", source: "1", key: "", previousKey: "", previousApproach: "" }, "2026-12-01T00:00:00Z").profile;
  const text = chatText(p, pack, []);
  for (const part of ['Name this chat "Analysis PS5"', "study-ref:abcdef0123", "SECRET", "Look at g", "Thm 5.36", "Forgets continuity", "smallest useful push"]) assert.ok(text.includes(part), part);
  assert.match(knowText(p, ["Theorem 5.36 (Analysis 1), 3 times"]), /Shaky[\s\S]*Analysis: IVT[\s\S]*keep forgetting/);
  assert.match(agentsText("KNOW", teachText(p)), /AI\/<course>\/<title>\.md[\s\S]*First-year[\s\S]*KNOW/);
});

test("the project prompt has the chat name and the files", () => {
  const job = { name: "Analysis PS6", about: "Analysis, Sheet 6", key: "a".repeat(32), question: "", files: [["Sheet", "/s/q.pdf"]], solutions: true };
  const text = projectText(job);
  assert.ok(text.startsWith('Name this chat "Analysis PS6".') && text.includes("- Sheet: /s/q.pdf") && text.includes("mark it against the solutions"));
  assert.ok(projectText({ ...job, question: "2 (A7FOUR)" }).includes("I am on question 2 (A7FOUR)."));
  assert.ok(projectText({ ...job, solutions: false }).includes("no solutions on file"));
});

test("practice prompts build on supplied work and reserve full corrections for marking", () => {
  const profile = emptyProfile("Me", "First-year");
  for (const text of [chatText(profile, pack, []), agentsText("", teachText(profile))]) {
    assert.match(text, /working I have already shown/);
    assert.match(text, /false claim from a true claim missing a reason/);
    assert.match(text, /smallest useful push/);
    assert.match(text, /finished-paper report.*Typst/);
  }
});
