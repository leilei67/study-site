import assert from "node:assert/strict";
import test from "node:test";
import { nextProblem, toTarget } from "../src/lib/next-up.ts";
import { matches } from "../src/lib/find-problem.ts";
import { unitProgress } from "../src/lib/work.ts";

const unit = (code, mode = "nonuni") => ({
  code, mode, target: [6, 9],
  problems: [1, 2, 3].map((n) => ({ code: `${code}${n}`, n, points: 3, required: n === 3 })),
});
const progress = (u, solved = [], started = true) => unitProgress(u, [], new Set(solved), started);

test("a university unit's distance to its target counts required problems", () => {
  assert.deepEqual(toTarget(progress(unit("UU", "uni"), ["UU1", "UU2"])), { points: 0, required: 1 });
  assert.deepEqual(toTarget(progress(unit("NN"), ["NN1"])), { points: 3, required: 0 });
});

test("the next problem is in a started unit, important ones first", () => {
  const u = (code, status, ...problems) => ({ code, status, problems: problems.map(([required, solved], i) => ({ code: `${code}${i}`, title: "", required, solved })) });
  const pick = (...units) => nextProblem(units)?.problem.code;
  assert.equal(pick(u("A", "new", [false, false]), u("B", "started", [false, false], [true, false])), "B1");
  assert.equal(pick(u("A", "started", [true, true]), u("B", "new", [false, false])), "B0");
  assert.equal(pick(u("A", "done", [true, true], [false, false]), u("B", "new", [false, false])), "B0");
  assert.equal(pick(u("A", "stretch", [true, true])), undefined);
});

test("finding a problem: every word must match, in any order and any case", () => {
  const entry = { code: "A7ENDS", words: "a7ends two endpoints sheet 7, q6 a07 analysis" };
  assert.ok(matches(entry, "  Endpoints a07 "));
  assert.ok(matches(entry, "a7e"));
  assert.ok(matches(entry, ""));
  assert.ok(!matches(entry, "endpoints haskell"));
});
