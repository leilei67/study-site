import assert from "node:assert/strict";
import test from "node:test";
import { dailyPoints, firstSolves, lastTwoMonths, levelHistory, longestStreak, submissions, timeAgo, unsolved } from "../src/lib/profile-stats.ts";

const problem = (code, D, points) => ({ code, title: code, D, points });
const analysis = { code: "A07", book: "Analysis", mode: "uni", target: [4, 9], problems: [problem("A", 2, 4), problem("B", 3, 5)] };
const cses = { code: "DPA", book: "CSES Problem Set", target: [4, 9], problems: [problem("C", 1, 4), problem("D", 4, 5)] };
const units = [analysis, cses];
const at = (day, hour = 12) => new Date(2026, 11, day, hour);
const pset = (unit, day, results, hours = 0) => ({ unit, results, hours, createdAt: at(day) });

test("a problem counts once, for its book, on the day it was first solved", () => {
  const psets = [pset("A07", 5, { A: "solved" }), pset("A07", 2, { A: "solved-hints", B: "partial" })]; // newest first, as the site reads them
  const marks = [{ problem: "A", at: at(9) }, { problem: "C", at: at(3) }, { problem: "RETIRED", at: at(1) }];
  assert.deepEqual(firstSolves(units, psets, marks).map((s) => [s.code, s.book, s.D, s.at.getDate()]),
    [["A", "Analysis", 2, 2], ["C", "CSES Problem Set", 1, 3]]);
});

test("unsolved problems were tried and never solved", () => {
  const psets = [pset("A07", 2, { A: "stuck", B: "partial" }), pset("A07", 5, { A: "solved" }), pset("DPA", 5, { C: "stuck" })];
  assert.deepEqual(unsolved(units, psets, [{ problem: "C", at: at(6) }]).map((p) => p.code), ["B"]);
});

test("a streak is the longest run of days, across months and inside a window", () => {
  const days = ["2026-12-02", "2026-11-29", "2026-12-01", "2026-11-30", "2026-12-20", "2026-12-21"];
  assert.equal(longestStreak(days), 4);
  assert.equal(longestStreak(days, "2026-12-02"), 2);
  assert.equal(longestStreak([]), 0);
});

test("the history has one entry per day of recorded work, with the level and the points earned so far", () => {
  // 4 spades is level 2, plus a unit at its target: level 1. Then 4 clubs × 1.3 for a D unit, another unit and 4 hours: 2 + (2 units) 0 + 2.
  const psets = [pset("DPA", 8, { C: "solved" }, 4), pset("A07", 2, { A: "solved" })];
  assert.deepEqual(levelHistory(units, psets, [{ problem: "A", at: at(2, 9) }]).map((h) => [h.at.getDate(), h.level, h.clubs, h.spades]), [[2, 3, 0, 4], [8, 7, 5, 4]]);
  assert.deepEqual(levelHistory(units, [], []), []);
});

test("a past paper adds its spades on the day it was first marked, and none for a mark of 0", () => {
  const paper = (day, title, score) => ({ course: "Haskell", title, mark: { score, total: 40 }, at: at(day) });
  const papers = [paper(3, "2020 01 January Test", 20), paper(3, "2021 01 January Test", 0), paper(5, "2024 Haskell January Test", 20)];
  const history = levelHistory(units, [pset("A07", 2, { A: "solved" })], [], papers);
  assert.deepEqual(history.map((h) => [h.at.getDate(), h.spades]), [[2, 4], [3, 14], [5, 34]]);
  assert.deepEqual(dailyPoints(history, at(5)).slice(-4).map((d) => d.spades), [4, 10, 0, 20]);
});

test("a paper adds its spades once, on the day it was first marked or upsolved", () => {
  const paper = (day, title) => ({ course: "Calculus", title, mark: { score: 30, total: 40 }, at: at(day) });
  const marked = [paper(3, "2020 01 January Test")], upsolved = [paper(5, "2020 01 January Test"), paper(5, "2025 05 May Exam")]; // the second has no mark of its own
  const history = levelHistory(units, [], [], [...marked, ...upsolved]);
  assert.deepEqual(history.map((h) => [h.at.getDate(), h.spades]), [[3, 10], [5, 30]]);
  assert.deepEqual(dailyPoints(history, at(6)).slice(-4).map((d) => d.spades), [10, 0, 20, 0]);
});

test("a blitz adds half its spades on its day, and the first real mark adds the rest on its own", () => {
  const paper = (day, title, blitz) => ({ course: "Haskell", title, mark: { score: 21, total: 30 }, at: at(day), blitz });
  const history = levelHistory(units, [], [], [paper(6, "2025 Haskell January Test"), paper(3, "2025 Haskell January Test", true), paper(5, "2020 Haskell January Test"), paper(6, "2020 Haskell January Test", true)]);
  assert.deepEqual(history.map((h) => [h.at.getDate(), h.spades]), [[3, 10], [5, 30], [6, 40]]);
  assert.deepEqual(dailyPoints(history, at(6)).slice(-4).map((d) => d.spades), [10, 0, 20, 10]);
});

test("points per day cover the last two weeks up to today, with zeros on days without any", () => {
  const psets = [pset("A07", 22, { B: "solved" }), pset("DPA", 20, { C: "solved" }), pset("A07", 2, { A: "solved" })];
  const days = dailyPoints(levelHistory(units, psets, [{ problem: "A", at: at(20) }]), at(22, 9));
  assert.deepEqual([days.length, days[0].date.getDate(), days[13].date.getDate()], [14, 9, 22]);
  assert.deepEqual(days.filter((d) => d.clubs || d.spades).map((d) => [d.date.getDate(), d.clubs, d.spades]), [[20, 5, 0], [22, 0, 5]]); // A counted on the 2nd
});

test("the dashboard shows last month and this month, whole, and moves on when a month ends", () => {
  const shown = (...today) => lastTwoMonths(new Date(...today)).map((days) => [days[0].getFullYear(), days[0].getMonth() + 1, days.length]);
  assert.deepEqual(shown(2026, 11, 31, 23, 59), [[2026, 11, 30], [2026, 12, 31]]);
  assert.deepEqual(shown(2027, 0, 1), [[2026, 12, 31], [2027, 1, 31]]);
  assert.deepEqual(shown(2028, 2, 31), [[2028, 2, 29], [2028, 3, 31]]);
});

test("submissions list every recorded result and marked problem, newest first", () => {
  const psets = [{ id: 7, ...pset("A07", 5, { A: "stuck", RETIRED: "solved" }) }, { id: 3, ...pset("DPA", 2, { C: "solved" }) }];
  assert.deepEqual(submissions(units, psets, [{ problem: "D", at: at(4) }]).map((s) => [s.code, s.book, s.result, s.pset]),
    [["A", "Analysis", "stuck", 7], ["D", "CSES Problem Set", "marked", null], ["C", "CSES Problem Set", "solved", 3]]);
});

test("times are told by calendar day, like Codeforces' last visit", () => {
  const now = at(23, 0);
  for (const [then, said] of [[at(23, 0), "today"], [at(22, 23), "yesterday"], [at(18), "5 days ago"], [new Date(2026, 9, 20), "2 months ago"], [new Date(2025, 10, 1), "13 months ago"], [new Date(2024, 1, 1), "2 years ago"]])
    assert.equal(timeAgo(then, now), said);
});
