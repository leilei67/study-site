import assert from "node:assert/strict";
import test from "node:test";
import { between, lastDays, lastWeeks, subjectColor, timeBySubject } from "../src/lib/subjects.ts";

const on = (d, h = 12) => new Date(2026, 11, d, h);
const dates = (list) => list.map((d) => `${d.getMonth() + 1}-${d.getDate()}`);

test("the last days end today, and the last weeks start on Mondays", () => {
  assert.deepEqual(dates(lastDays(on(2), 3)), ["11-30", "12-1", "12-2"]);
  assert.deepEqual(dates(lastWeeks(on(24), 3)), ["12-7", "12-14", "12-21"]); // 24 December 2026 is a Thursday
  assert.deepEqual(dates(lastWeeks(on(27), 1)), ["12-21"]); // Sunday ends the week
  assert.deepEqual(dates(lastWeeks(on(28), 1)), ["12-28"]);
});

test("each paper is in one day, from midnight to midnight", () => {
  const papers = [on(24, 0), on(23, 23), on(24, 23), on(1)].map((at) => ({ at }));
  assert.deepEqual(between(papers, lastDays(on(24), 3)).map((l) => l.length), [0, 1, 2]);
});

test("time goes to the course of a unit, sheet or paper", () => {
  const spent = new Map([["A06", { hours: 1 }], ["Analysis 2020 January Test", { hours: 2 }], ["Haskell Lab 1", { hours: .5 }],
    ["Analysis 2 2027 May Exam", { hours: 4 }], ["B01", { hours: 9 }], ["", { hours: 9 }]]);
  const course = (code) => ({ A06: "Analysis", B01: "Competitive programming" })[code];
  assert.deepEqual(timeBySubject(spent, ["Analysis", "Analysis 2", "Haskell", "Calculus"], course), [
    { subject: "Analysis", hours: 3 }, { subject: "Analysis 2", hours: 4 }, { subject: "Haskell", hours: .5 }, { subject: "Calculus", hours: 0 }]);
});

test("a subject keeps its colour when a course is added", () => {
  assert.equal(subjectColor("Haskell", ["Analysis", "Calculus", "Haskell"]), "subject2");
  assert.equal(subjectColor("Haskell", ["Algebra", "Haskell"]), "subject2");
  assert.equal(subjectColor("Algebra", ["Algebra", "Haskell"]), "subject3");
});
