import assert from "node:assert/strict";
import test from "node:test";
import { matchPaper, readSession } from "../src/lib/ai-log.ts";
import { resumeCommand, safeName, toolEnv, windowsClaude } from "../src/lib/platform.ts";

test("Claude Code is found on Windows, installed by itself or with npm", () => {
  const home = "C:\\Users\\me", env = { Path: 'C:\\Windows;"C:\\My tools"', APPDATA: "C:\\Users\\me\\AppData\\Roaming" };
  const find = (...files) => windowsClaude(env, home, (f) => files.includes(f)), npm = `${env.APPDATA}\\npm`, pkg = `${npm}\\node_modules\\@anthropic-ai\\claude-code`;
  assert.equal(find(), null);
  assert.deepEqual(find("C:\\My tools\\claude.exe"), { file: "C:\\My tools\\claude.exe", args: [] });
  assert.equal(find(`${home}\\.local\\bin\\claude.exe`).file, `${home}\\.local\\bin\\claude.exe`);
  assert.equal(find(`${npm}\\claude.cmd`, `${pkg}\\bin\\claude.exe`).file, `${pkg}\\bin\\claude.exe`);
  assert.deepEqual(find(`${npm}\\claude.cmd`, `${pkg}\\cli.js`), { file: process.execPath, args: [`${pkg}\\cli.js`] });
});

test("the command to continue a chat fits the system's terminal", () => {
  assert.equal(resumeCommand("C:\\Users\\me\\it's", "abc", true), "Set-Location -LiteralPath 'C:\\Users\\me\\it''s'; claude --resume abc");
  assert.equal(resumeCommand("/Users/me/it's", "abc", false), "cd '/Users/me/it'\\''s' && claude --resume abc");
});

test("programs are looked for in each system's own folders", () => {
  assert.equal(toolEnv({ PATH: "/usr/bin" }, "/Users/me", false).PATH, "/usr/bin:/Users/me/.local/bin:/opt/homebrew/bin:/usr/local/bin");
  const env = toolEnv({ Path: "C:\\Windows", LOCALAPPDATA: "C:\\L" }, "C:\\Users\\me", true);
  assert.deepEqual(env, { Path: "C:\\Windows;C:\\L\\Microsoft\\WinGet\\Links", LOCALAPPDATA: "C:\\L" }); // one path variable, not two
});

test("titles become file names that Windows accepts", () => {
  assert.equal(safeName('Sheet 3: "limits"? <a|b>*'), "Sheet 3- -limits-- -a-b--");
  assert.deepEqual(["Week 1.", "..", "CON", "aux.1", "Sheet 5"].map(safeName), ["Week 1", "untitled", "_CON", "_aux.1", "Sheet 5"]);
});

test("Windows paths in chats are recognised", () => {
  const text = "\n# Files mentioned by the user:\n\n## Sheet6.pdf: C:\\Users\\me\\Sheet6.pdf\n\n## My request:\nhelp with 2\n";
  const log = readSession("chatgpt-app", "s", JSON.stringify({ type: "response_item", timestamp: "2026-12-01T10:00:00Z", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } }));
  assert.deepEqual([log.title, log.files], ["help with 2", ["Sheet6.pdf"]]);
  const known = [{ key: "aaaaaaaa", names: ["Analysis/Sheet6.pdf"], statements: [] }];
  assert.equal(matchPaper('see "C:\\library\\Problem sheets\\Analysis\\Sheet6.pdf"', known, () => 0, 0.7), "aaaaaaaa");
});
