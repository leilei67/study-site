import assert from "node:assert/strict";
import test from "node:test";
import { levelInfo, weightedClubs, meter } from "../src/lib/levels.ts";
import { unitProgress } from "../src/lib/work.ts";

const unit = { code: "ANG", problems: [{ code: "A", points: 4 }, { code: "B", points: 3 }], target: [4, 7] };
const record = { results: { A: "solved-hints", B: "partial" }, hours: 2 };

test("OTIS syllabus example and next squares", () => {
  const { level, rank, meters } = levelInfo(52, 10, 0, 7);
  assert.deepEqual([level, rank], [12, "Tenderfoot"]);
  assert.deepEqual(meters.map((m) => m.next), [64, 16, 1, 9]);
  assert.equal(meter(4).fraction, 0);
  assert.equal(weightedClubs([{ unit, clubs: 2 }, { unit: { code: "D01" }, clubs: 10 }, { unit: { code: "Z01" }, clubs: 10 }]), 30);
});

test("a marked problem and recorded work count once", () => {
  const marked = unitProgress(unit, [], new Set(["A", "OUTSIDE"]), false);
  assert.deepEqual([marked.clubs, marked.status], [4, "done"]);
  const both = unitProgress(unit, [record, record], new Set(["A"]), false);
  assert.deepEqual([both.clubs, both.hours, both.marked.size], [4, 4, 0]);
  assert.equal(unitProgress(unit, [], new Set(), true).status, "started");
});

test("a university unit needs its required problems as well as the point target", () => {
  const u = { ...unit, mode: "uni", problems: [unit.problems[0], { ...unit.problems[1], required: true }] };
  assert.equal(unitProgress(u, [], new Set(["A"]), false).status, "started");
  assert.equal(unitProgress(u, [], new Set(["A","B"]), false).status, "stretch");
});

test("previous editions preserve hours without crediting retired questions", () => {
  const revised = { ...unit, problems: [{ ...unit.problems[1], n: "S1" }], archivedProblems: [unit.problems[0]] };
  const progress = unitProgress(revised, [record], new Set(["A"]), false);
  assert.deepEqual([progress.hours, progress.credited.size, progress.solved.size, progress.clubs], [2, 0, 0, 0]);
});
