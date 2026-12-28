import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { addTotals, missing, savePaper } from "../src/lib/install-papers.ts";

const PDF = Buffer.from("%PDF-1.7 paper"), paper = (name, more = {}) => ({ course: "Analysis", name, size: PDF.length, total: null, ...more });
const library = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "papers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "library");
};

test("papers are added, and a file that is there is never replaced", (t) => {
  const dir = library(t), a = paper("2024 May Exam - Questions.pdf"), b = paper("2024 May Exam - Solutions.pdf"), folder = path.join(dir, "PPQs/Analysis/2024 May Exam");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, a.name), "mine, with notes");
  assert.deepEqual(missing(dir, [a, b]), [b]);
  for (const f of [a, b]) savePaper(dir, f, PDF);
  assert.deepEqual(readdirSync(folder), [a.name, b.name]);
  assert.equal(readFileSync(path.join(folder, a.name), "utf8"), "mine, with notes");
  assert.deepEqual(missing(dir, [a, b]), []);
});

test("half a file, a page that is not a PDF and a bad name add nothing", (t) => {
  const dir = library(t), a = paper("2024 May Exam - Questions.pdf");
  assert.throws(() => savePaper(dir, a, PDF.subarray(0, 8)), /whole/);
  assert.throws(() => savePaper(dir, { ...a, size: 14 }, Buffer.from("<html> a page>")), /whole/);
  for (const bad of [paper("../x - Questions.pdf"), paper("x - My answers.pdf"), paper("x - Questions.sh"), paper(a.name, { course: ".." }), paper(a.name, { course: "A/../.." }), paper("x\n - Questions.pdf")]) {
    assert.deepEqual(missing(dir, [bad]), []);
    savePaper(dir, bad, PDF);
  }
  assert.ok(!existsSync(dir));
});

test("totals are added beside yours, and a file that cannot be read is left alone", (t) => {
  const dir = library(t), file = path.join(dir, "paper-totals.json"), files = [paper("2024 May Exam - Questions.pdf", { total: 120 }), paper("2023 May Exam - Questions.pdf", { total: 80 })];
  addTotals(dir, files);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { "Analysis/2023 May Exam": 80, "Analysis/2024 May Exam": 120 });
  writeFileSync(file, '{"Analysis/2024 May Exam": 100}');
  addTotals(dir, files);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { "Analysis/2023 May Exam": 80, "Analysis/2024 May Exam": 100 });
  writeFileSync(file, "{oops");
  addTotals(dir, files);
  assert.equal(readFileSync(file, "utf8"), "{oops");
});

test("the files a Haskell test starts from go in its Skeleton folder", (t) => {
  const dir = library(t), code = Buffer.from("module Types where"), at = (name) => ({ course: "Haskell", name: `2025 Haskell January Test - ${name}`, size: code.length, total: null });
  savePaper(dir, at("Skeleton Types.hs"), code);
  assert.equal(readFileSync(path.join(dir, "PPQs/Haskell/2025 Haskell January Test/Skeleton/Types.hs"), "utf8"), code.toString());
  assert.throws(() => savePaper(dir, at("Skeleton bits.pdf"), code), /whole/);
  for (const bad of ["Skeleton ../Types.hs", "Skeleton a/b.hs", "Skeleton .x.hs", "Skeleton run.sh", "My work Types.hs"]) assert.deepEqual(missing(dir, [at(bad)]), [], bad);
});
