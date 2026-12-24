import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => JSON.parse(readFileSync(new URL(`../content/${file}`, import.meta.url), "utf8"));
const chapters = read("usaco.json");
const made = read("index.json").books.find((b) => b.title === "USACO Bronze").chapters
  .map((c) => ({ chapter: chapters.find((x) => x.number === c.number), unit: read(`units/${c.units[0].code}.json`) }));

test("a USACO chapter has every problem of the guide, and exactly its starred problems are required", () => {
  for (const { chapter, unit } of made) {
    assert.equal(unit.problems.length, chapter.problems);
    const required = unit.problems.filter((p) => p.required);
    assert.equal(required.length, chapter.starred);
    assert.equal(required.reduce((sum, p) => sum + p.points, 0), unit.target[0]);
    for (const p of unit.problems) assert.match(p.link, /^https:\/\/usaco\.org\//, p.code);
  }
});

test("every USACO hint and walkthrough step has an answer", () => {
  for (const { unit } of made) {
    for (const p of unit.problems) for (const h of p.hints) assert.match(h.html, /<summary>Show answer<\/summary>\S/, `${p.code} ${h.pct}%`);
    for (const e of unit.examples) e.steps.forEach((_, i) => assert.ok(e.solution.includes(`<b>Step ${i + 1}.</b>`), `${e.code} step ${i + 1}`));
  }
});
