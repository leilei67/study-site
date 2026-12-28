import assert from "node:assert/strict";
import test from "node:test";
import { ghost, placeFor, suggest } from "../src/lib/study-suggest.ts";
import { addDays, monthOf, weekOf } from "../src/lib/study-time.ts";

const unit = (place, course, name) => ({ place, name, course, kind: "Unit" });
const own = (name, kind = "Used before") => ({ place: name, name, course: "", kind });
const A06 = unit("A06", "Analysis", "Sheet 6 · Absolute convergence and power series"), C06 = unit("C06", "Calculus", "Sheet 6 · Series and Taylor’s theorem");
const C07 = unit("C07", "Calculus", "Sheet 7 · Fourier series"), paper = own("Analysis 2020 January Test", "Past paper"), rudin = own("Reading Rudin");
const titles = [rudin, A06, C06, C07, paper];
const found = (typed, near = []) => suggest(typed, titles, near).map((t) => t.place);

test("a title is found by its start, its course, its code, a later word or its short name", () => {
  assert.deepEqual(found("sheet 6"), ["A06", "C06"]);
  assert.deepEqual(found("calculus s"), ["C06", "C07"]);
  assert.deepEqual(found("c07"), ["C07"]);
  assert.deepEqual(found("fourier"), ["C07"]);
  assert.deepEqual(found("analysis ps6"), ["A06"]);
  assert.deepEqual(found("rud"), ["Reading Rudin"]);
  assert.deepEqual(found("chess"), []);
});

test("what I was on nearest to the block comes first, but a title that starts with my typing beats it", () => {
  assert.deepEqual(found("sheet 6", ["C06"]), ["C06", "A06"]);
  assert.deepEqual(found("", ["C07", paper.place]).slice(0, 3), ["C07", paper.place, rudin.place]);
  assert.deepEqual(found("analysis", [paper.place]), [paper.place, "A06"]);
  assert.deepEqual(found("series", ["C06"])[0], "C06");
});

test("the prediction completes my typing, or names the title when I typed another part", () => {
  assert.equal(ghost("she", A06), "et 6 · Absolute convergence and power series");
  assert.equal(ghost("Calculus Sheet 7", C07), " · Fourier series");
  assert.equal(ghost("fourier", C07), "  → Sheet 7 · Fourier series");
});

test("typing a known name or code assigns the block, and anything else stays in my own words", () => {
  assert.equal(placeFor("sheet 7 · fourier series", titles), "C07");
  assert.equal(placeFor(" a06 ", titles), "A06");
  assert.equal(placeFor("Maths  society talk", titles), "Maths society talk");
  assert.equal(placeFor("Sheet 6", titles), "Sheet 6"); // two units start like this, so it is not assigned to either
  assert.equal(placeFor("  ", titles), "");
});

test("weeks start on Monday and months are shown in whole weeks, across years and clock changes", () => {
  assert.deepEqual([addDays("2026-12-31", 1), addDays("2027-03-01", -1), addDays("2027-03-28", 1)], ["2027-01-01", "2027-02-28", "2027-03-29"]);
  const week = weekOf("2026-12-24");
  assert.deepEqual([week.length, week[0], week[6]], [7, "2026-12-21", "2026-12-27"]);
  assert.equal(weekOf("2026-12-27")[0], "2026-12-21");
  const month = monthOf("2026-12-24");
  assert.deepEqual([month.length, month[0], month.at(-1)], [35, "2026-11-30", "2027-01-03"]);
});
