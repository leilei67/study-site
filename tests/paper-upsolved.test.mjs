import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { readUpsolved, upsolvedPath, writeUpsolved } from "../src/lib/paper-upsolved.ts";

test("an upsolved mark is kept apart from the real mark, per paper, and clearing it leaves no file", t => {
  const root = mkdtempSync(path.join(tmpdir(), "paper-upsolved-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paper = { course: "Calculus", title: "2021 01 January Test" };
  const report = path.join(root, "PPQs", paper.course, paper.title, "Marking.typ");
  mkdirSync(path.dirname(report), { recursive: true });
  writeFileSync(report, "Mark: 28/40\n");
  assert.equal(readUpsolved(root, paper), null);
  writeUpsolved(root, paper, { score: 37.5, total: 40 });
  assert.equal(readFileSync(report, "utf8"), "Mark: 28/40\n");
  writeFileSync(report, "Mark: 30/40\n"); // marked again
  assert.deepEqual(readUpsolved(root, paper), { score: 37.5, total: 40 });
  assert.equal(readUpsolved(root, { ...paper, course: "Analysis" }), null);
  assert.equal(readUpsolved(root, { ...paper, title: "2020 01 January Test" }), null);
  writeUpsolved(root, paper, null);
  assert.equal(readUpsolved(root, paper), null);
  assert.ok(!existsSync(upsolvedPath(root, paper)));
  writeUpsolved(root, paper, null); // nothing to remove
});

test("changing an upsolved mark keeps the day the paper was first upsolved", async t => {
  const root = mkdtempSync(path.join(tmpdir(), "paper-upsolved-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paper = { course: "Calculus", title: "2021 01 January Test" }, first = () => statSync(upsolvedPath(root, paper)).birthtimeMs;
  writeUpsolved(root, paper, { score: 30, total: 40 });
  const at = first();
  await new Promise(done => setTimeout(done, 20));
  writeUpsolved(root, paper, { score: 40, total: 40 });
  assert.equal(first(), at);
  assert.equal(readUpsolved(root, paper).score, 40);
});
