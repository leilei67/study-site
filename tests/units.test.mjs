import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => JSON.parse(readFileSync(new URL(`../content/${file}`, import.meta.url), "utf8"));
const codes = read("index.json").books.flatMap((b) => b.chapters.flatMap((c) => c.units.map((u) => u.code)));
const inPublic = (file) => existsSync(new URL(`../public/figs/${file}`, import.meta.url));

test("every unit has a picture: public/figs/unit-<CODE>.svg, or a diagram of its own", () => {
  for (const code of codes) {
    const unit = read(`units/${code}.json`);
    const fig = unit.examples[0]?.fig ?? unit.problems.map((p) => p.hints[0]?.html.match(/fig-[0-9a-f]{16}\.svg/)?.[0]).find(Boolean);
    assert.ok(inPublic(`unit-${code}.svg`) || (fig && inPublic(fig)), `${code} has no picture`);
  }
});

test("every handout has a cover (after changing a PDF, run scripts/make-covers.py)", () => {
  for (const code of codes.filter((c) => read(`units/${c}.json`).hasPdf))
    assert.ok(existsSync(new URL(`../public/covers/${code}.png`, import.meta.url)), `${code} has no cover`);
});

test("the wiki files every unit under one module (after editing wiki/, run scripts/build-wiki.py)", () => {
  assert.deepEqual(read("wiki.json").pages.flatMap((p) => p.units).sort(), [...codes].sort());
});

test("the questions of a university's own sheet come without answers: this repo is public", () => {
  for (const code of ["A06", "A07", "C06", "C07"]) for (const p of read(`units/${code}.json`).problems.filter((p) => typeof p.n === "number")) {
    assert.match(p.solution + p.tutor.solution, /^(This question is from a university’s own problem sheet[^.]*\.){2}$/, `${p.code} has its solution`);
    assert.deepEqual([p.key, p.tutor.key, p.insights, p.solutionFig, p.tutor.hints.filter((h) => h.text.includes("\nAnswer: "))], ["", "", [], null, []], `${p.code} gives an answer away`);
  }
});
