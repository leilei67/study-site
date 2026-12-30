import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { blitzPath, canBlitz, readBlitz, writeBlitz } from "../src/lib/paper-blitz.ts";

test("a blitz mark is kept apart from the real mark, keeps its report, and leaves no file once it is cleared", t => {
  const root = mkdtempSync(path.join(tmpdir(), "paper-blitz-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paper = { course: "Haskell", title: "2021 Haskell January Test" }, file = blitzPath(root, paper);
  const report = path.join(root, "PPQs", paper.course, paper.title, "Marking.typ");
  assert.deepEqual(readBlitz(root, paper), { mark: null, feedback: "" });
  writeBlitz(root, paper, null); // nothing to remove
  mkdirSync(path.dirname(report), { recursive: true });
  writeFileSync(report, "Mark: 36/40\n");
  writeBlitz(root, paper, { score: 28, total: 40 });
  assert.deepEqual(readBlitz(root, paper).mark, { score: 28, total: 40 });
  assert.equal(readFileSync(report, "utf8"), "Mark: 36/40\n");
  assert.equal(readBlitz(root, { ...paper, title: "2020 Haskell January Test" }).mark, null);
  writeFileSync(file, "Mark: 28/40\n\n- Quick on question 1.\n"); // the AI marked it
  writeBlitz(root, paper, { score: 29, total: 40 });
  assert.equal(readFileSync(file, "utf8"), "Mark: 29/40\n\n- Quick on question 1.\n");
  writeBlitz(root, paper, null);
  assert.deepEqual(readBlitz(root, paper), { mark: null, feedback: "- Quick on question 1." });
  writeFileSync(file, "Mark: 28/40\n");
  writeBlitz(root, paper, null);
  assert.ok(!existsSync(file));
});

test("only Haskell papers can be blitzed, and a blitz file beside another paper is ignored", t => {
  const root = mkdtempSync(path.join(tmpdir(), "paper-blitz-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const haskell = { course: "Haskell", title: "2024 Haskell Interim Test" }, other = { course: "Calculus", title: "2021 01 January Test" };
  for (const paper of [haskell, other]) writeBlitz(root, paper, { score: 21, total: 30 });
  assert.deepEqual([haskell, other].map(canBlitz), [true, false]);
  assert.deepEqual(readBlitz(root, haskell).mark, { score: 21, total: 30 });
  assert.deepEqual(readBlitz(root, other), { mark: null, feedback: "" });
});
