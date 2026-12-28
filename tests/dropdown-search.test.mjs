import assert from "node:assert/strict";
import test from "node:test";
import { search } from "../src/lib/dropdown-search.ts";

const option = (group, label) => ({ value: label, label, group });
const options = [{ value: "", label: "Another sheet" }, option("Analysis", "Analysis, Sheet 1"), option("Analysis", "Analysis, Sheet 10"),
  option("Haskell", "Haskell, Lab 4 L-Systems"), option("Calculus · Sheets", "Sheet 1")];
const labels = (typed) => search(options, typed).map((o) => o.label);
const marked = (typed) => search(options, typed).map((o) => o.marks.map((i) => o.label[i]).join(""));

test("nothing typed shows every option with nothing marked", () => {
  assert.equal(search(options, " ").length, options.length);
  assert.ok(search(options, "").every((o) => !o.marks.length));
});

test("words match in any order and any case, and the group counts", () => {
  assert.deepEqual(labels("1 ANALYSIS"), ["Analysis, Sheet 1", "Analysis, Sheet 10"]);
  assert.deepEqual(labels("calc 1"), ["Sheet 1"]);
  assert.deepEqual(marked("calc 1"), ["1"]);
});

test("letters with gaps match only when no option has the words", () => {
  assert.deepEqual(labels("hl4"), ["Haskell, Lab 4 L-Systems"]);
  assert.deepEqual(marked("hl4"), ["Hl4"]);
  assert.deepEqual(labels("lab"), ["Haskell, Lab 4 L-Systems"]);
  assert.deepEqual(labels("zzz"), []);
});
