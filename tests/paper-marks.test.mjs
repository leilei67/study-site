import assert from "node:assert/strict";
import test from "node:test";
import { average, chatName, firstDone, paperSpades, parseMark, percent, sameSheet, shortName, sittingOf } from "../src/lib/paper-marks.ts";

test("papers are sorted into January, Interim and May by their names", () => {
  for (const [title, sitting, name] of [
    ["2020 01 January Test", "January", "2020"], ["2024 Haskell January Test", "January", "2024"],
    ["2026 02 Mid-term", "Interim", "2026"], ["2024 Haskell Interim Test", "Interim", "2024"],
    ["2025 05 May Exam", "May", "2025"], ["2020 Resit", "May", "2020 resit"], ["Specimen paper", "Other", "Specimen paper"],
  ]) assert.deepEqual([sittingOf(title), shortName(title)], [sitting, name]);
});

test("a mark is a number out of the paper's total, a fraction or a percentage", () => {
  assert.deepEqual(parseMark(" 34 ", 40), { score: 34, total: 40 });
  assert.deepEqual(parseMark("17.5 / 20", 40), { score: 17.5, total: 20 });
  assert.deepEqual(parseMark("85%", 40), { score: 85, total: 100 });
  assert.equal(parseMark("  ", 40), null);
  for (const [text, total] of [["34", null], ["41", 40], ["3/0", 40], ["-3", 40], ["abc", 40], ["1/2/3", 40]]) assert.ok(parseMark(text, total).error, text);
});

test("the average weighs every paper the same", () => {
  assert.equal(percent({ score: 34, total: 40 }), 85);
  assert.equal(average([{ score: 20, total: 40 }, { score: 120, total: 120 }]), 75);
  assert.equal(average([]), null);
});

test("a paper is worth spades once its mark is above 0, however high it is", () => {
  const spades = (title, score) => paperSpades([{ course: "Analysis", title, mark: { score, total: 40 } }]);
  for (const [title, worth] of [["2020 01 January Test", 10], ["2024 Haskell January Test", 20], ["2024 Haskell Interim Test", 20], ["2025 05 May Exam", 20], ["2026 02 Mid-term", 20], ["2020 Resit", 20]])
    assert.deepEqual([0, 0.5, 40].map((score) => spades(title, score)), [0, worth, worth], title);
  assert.equal(paperSpades([]), 0);
});

test("a paper that is both marked and upsolved is worth its spades once", () => {
  const paper = (course, title, score) => ({ course, title, mark: { score, total: 40 } }), haskell = "2023 Haskell January Test", january = "2020 01 January Test";
  assert.equal(paperSpades([paper("Haskell", haskell, 26), paper("Haskell", haskell, 40)]), 20);
  assert.equal(paperSpades([paper("Haskell", haskell, 0), paper("Haskell", haskell, 40)]), 20); // the mark of 0 earned nothing
  assert.equal(paperSpades([paper("Analysis", january, 30), paper("Calculus", january, 30)]), 20); // two papers with one title
});

test("a blitz is worth half the spades, topped up to all of them by a mark or an upsolved mark", () => {
  const paper = (title, score, blitz) => ({ course: "Haskell", title, mark: { score, total: 30 }, blitz }), jan = "2024 Haskell January Test";
  assert.deepEqual([jan, "2024 Haskell Interim Test"].map((title) => paperSpades([paper(title, 21, true)])), [10, 10]);
  assert.equal(paperSpades([paper(jan, 21, true), paper(jan, 30)]), 20);
  assert.equal(paperSpades([paper(jan, 30), paper(jan, 21, true)]), 20); // in either order
  assert.equal(paperSpades([paper(jan, 21, true), paper(jan, 0)]), 10); // a mark of 0 adds nothing
  assert.equal(paperSpades([paper(jan, 0, true)]), 0);
});

test("a chat is named after its sheet or paper", () => {
  for (const [course, title, name] of [
    ["Analysis", "Sheet 6", "Analysis PS6"], ["Analysis", "Problem Sheet 6", "Analysis PS6"], ["Analysis", "Sheet 7 · Uniform continuity", "Analysis PS7"],
    ["Analysis", "Unseen 7", "Analysis Unseen 7"], ["Haskell", "Lab 2 Haskell Cryptography", "Haskell Lab 2 Haskell Cryptography"],
    ["Analysis", "2020 01 January Test", "Analysis 2020 Jan"], ["Calculus", "2026 02 Mid-term", "Calculus 2026 Interim"],
    ["Calculus", "2025 05 May Exam", "Calculus 2025 May"], ["Calculus", "2020 Resit", "Calculus 2020 Resit"],
    ["Haskell", "2024 Haskell Interim Test", "Haskell 2024 Interim"],
  ]) assert.equal(chatName(course, title), name);
});

test("a unit is linked to the sheet it was made from", () => {
  assert.ok(sameSheet("Sheet 7 · Uniform continuity", "Problem Sheet 7"));
  assert.ok(sameSheet("Unseen 7 · Compactness", "Unseen 7"));
  for (const [unit, sheet] of [["Sheet 7 · Uniform continuity", "Sheet 17"], ["Sheet 7 · Uniform continuity", "Unseen 7"], ["Logic exercises 10 · Proofs", "Logic exercises 1"]])
    assert.ok(!sameSheet(unit, sheet), `${unit} / ${sheet}`);
});

test("a paper is done once, on the day it was first marked or upsolved", () => {
  const paper = (title, day) => ({ course: "Calculus", title, at: new Date(2026, 11, day) });
  const marked = [paper("2022", 26), paper("2020", 24)], upsolved = [paper("2020", 26), paper("2021", 25), paper("2022", 25)];
  assert.deepEqual(firstDone([...marked, ...upsolved]).map((p) => [p.title, p.at.getDate()]), [["2020", 24], ["2021", 25], ["2022", 25]]);
  assert.equal(firstDone([paper("2020", 24), { ...paper("2020", 25), course: "Analysis" }]).length, 2);
});
