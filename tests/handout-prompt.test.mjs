import assert from "node:assert/strict";
import test from "node:test";
import { handoutPrompt } from "../src/lib/handout-prompt.ts";

const folders = { site: "/s", library: "/s/library" };

test("the handout prompt names the chat, the files and the skill", () => {
  const text = handoutPrompt(folders, { key: "k", course: "Analysis", title: "Sheet 8", questions: "/s/library/q.pdf", solutions: "/s/library/a.pdf" });
  assert.ok(text.startsWith('Name this chat "Analysis PS8 handout".'));
  for (const part of ["Sheet: /s/library/q.pdf", "Official solutions: /s/library/a.pdf", "Lecture notes: /s/library/Notes/Analysis", "folder to work in: /s\n",
    "skills/uni-handouts/SKILL.md", 'course to "Analysis"', 'chapterTitle with "Sheet 8 · "']) assert.ok(text.includes(part), part);
  assert.match(handoutPrompt(folders, { key: "k", course: "Analysis", title: "Sheet 8", questions: "/q.pdf" }), /Official solutions: none/);
});

test("a sheet that is not in the folder yet is attached and saved there", () => {
  const text = handoutPrompt(folders);
  assert.ok(text.includes("Sheet: attached to this message") && text.includes("/s/library/Problem sheets/<course>/Sheet <number> - Questions.pdf") && !text.includes("undefined"));
});
