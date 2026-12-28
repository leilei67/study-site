import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { readReflection, writeReflection } from "../src/lib/paper-reflection.ts";

test("reflections survive re-marking, stay separate per paper and reject stale edits", t => {
  const root = mkdtempSync(path.join(tmpdir(), "paper-reflection-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paper = { course: "Analysis", title: "Specimen paper" };
  const report = path.join(root, "PPQs", paper.course, paper.title, "Marking.typ");
  mkdirSync(path.dirname(report), { recursive: true });
  writeFileSync(report, "Mark: 10/40");
  const draft = "Notes\n- First $x$.\n- Then $y$ ≥ $x$.";
  assert.equal(readReflection(root, paper), "");
  assert.equal(writeReflection(root, paper, "", draft), null);
  assert.equal(readFileSync(report, "utf8"), "Mark: 10/40");
  writeFileSync(report, "Mark: 11/40");
  assert.equal(readReflection(root, paper), draft);
  assert.equal(readReflection(root, { ...paper, course: "Calculus" }), "");
  assert.equal(readReflection(root, { ...paper, title: "Another paper" }), "");
  assert.equal(writeReflection(root, paper, draft, "Updated"), null);
  assert.match(writeReflection(root, paper, draft, "Other tab"), /changed elsewhere/);
  assert.equal(readReflection(root, paper), "Updated");
  assert.equal(writeReflection(root, paper, "Updated", ""), null);
  assert.equal(readReflection(root, paper), "");
  assert.equal(readFileSync(report, "utf8"), "Mark: 11/40");
});
