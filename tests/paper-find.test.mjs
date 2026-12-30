import assert from "node:assert/strict";
import test from "node:test";
import { findPapers } from "../src/lib/paper-find.ts";

const papers = [
  ["Analysis", "2024 01 January Test"], ["Analysis", "2024 05 May Exam"], ["Analysis", "2026 02 Mid-term"],
  ["Calculus", "2020 01 January Test"], ["Calculus", "2020 Resit"],
  ["Haskell", "2024 Haskell January Test"], ["Haskell", "2024 Haskell Interim Test"], ["Haskell", "2019 Haskell January Test"],
  ["Linear algebra", "2024 June Paper"], ["Linear algebra", "2024 June Paper 2"],
].map(([course, title]) => ({ course, title }));
const found = (asked) => findPapers(asked, papers).map((p) => `${p.course}/${p.title}`);

test("a paper is found by its chat name, its full name, or its words in any order", () => {
  for (const asked of ["Analysis 2024 Jan", "analysis january 2024", "Analysis/2024 01 January Test", "  Analysis, 2024 (Jan) "]) assert.deepEqual(found(asked), ["Analysis/2024 01 January Test"], asked);
  for (const asked of ["Analysis 2026 mid-term", "analysis 2026 midterm", "Analysis 2026 Interim"]) assert.deepEqual(found(asked), ["Analysis/2026 02 Mid-term"], asked);
  assert.deepEqual(found("calc 2020 resit"), ["Calculus/2020 Resit"]);
  assert.deepEqual(found("Haskell 2019"), ["Haskell/2019 Haskell January Test"]);
});

test("a name that fits several papers gives them all, and one that fits none gives nothing", () => {
  assert.deepEqual(found("Haskell 2024"), ["Haskell/2024 Haskell January Test", "Haskell/2024 Haskell Interim Test"]);
  assert.deepEqual(found("Analysis 2019 Jan"), []);
  assert.equal(found("").length, papers.length);
});

test("a full name finds its own paper when a longer name contains it", () => {
  assert.deepEqual(found("Linear algebra/2024 June Paper"), ["Linear algebra/2024 June Paper"]);
  assert.deepEqual(found("linear algebra 2024 june"), ["Linear algebra/2024 June Paper", "Linear algebra/2024 June Paper 2"]);
});
