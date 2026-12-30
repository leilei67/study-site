import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { haskellStarter } from "../src/lib/haskell-starter.ts";
import { prepareWork, readWork, writeWork } from "../src/lib/haskell-work.ts";
import { markingPrompt } from "../src/lib/paper-marking.ts";

function setup(t, year, names) {
  const library = mkdtempSync(path.join(tmpdir(), "jan-test-"));
  t.after(() => rmSync(library, { recursive: true, force: true }));
  const paper = { course: "Haskell", title: year + " Haskell January Test" };
  const home = path.join(library, "PPQs", paper.course, paper.title), folder = path.join(home, "Skeleton");
  mkdirSync(folder, { recursive: true });
  const spec = path.join(home, paper.title + " - Questions.pdf");
  writeFileSync(spec, "%PDF-");
  for (const name of names) writeFileSync(path.join(folder, name), name);
  return { library, paper, spec, folder };
}

test("the January spec and skeleton stay together without including an attempt or interim test", t => {
  const files = ["Int.hs", "Types.hs", "Examples.hs", "Utilities.hs"];
  const { library, paper, spec, folder } = setup(t, 2024, [...files, "Solution.hs", "Int.o"]);
  const starter = haskellStarter(library, paper);
  assert.equal(starter.spec, spec);
  assert.deepEqual(starter.missing, []);
  assert.deepEqual(starter.files.map(f => f.path), files.map(name => path.join(folder, name)));
  const interim = { ...paper, title: "2024 Haskell Interim Test" };
  mkdirSync(path.join(library, "PPQs/Haskell", interim.title, "Skeleton"), { recursive: true });
  writeFileSync(spec.replaceAll("January", "Interim"), "%PDF-");
  assert.equal(haskellStarter(library, interim), null);
  assert.equal(haskellStarter(library, { ...paper, course: "Analysis" }), null);
  rmSync(spec);
  assert.equal(haskellStarter(library, paper), null);
});

test("an unavailable module cannot be substituted from another year", t => {
  const { library, folder, paper } = setup(t, 2025, ["Parser.hs", "Types.hs", "Lexer.hs"]);
  const other = path.join(library, "PPQs/Haskell/2024 Haskell January Test/Skeleton");
  mkdirSync(other, { recursive: true });
  writeFileSync(path.join(other, "Examples.hs"), "examples");
  symlinkSync(path.join(other, "Examples.hs"), path.join(folder, "Examples.hs"));
  assert.deepEqual(haskellStarter(library, paper).missing, ["Examples.hs"]);
});

test("the 2010 suffix trees paper uses the archive year even with 2009 printed on the cover", t => {
  const { library, paper, spec, folder } = setup(t, 2010, ["template.hs"]);
  const starter = haskellStarter(library, paper);
  assert.equal(starter.topic, "Suffix Trees");
  const prompt = markingPrompt({ ...paper, total: null, folder: path.dirname(spec), saveTo: "/marks.typ", questions: spec, skeleton: starter.files[0].path });
  assert.ok(prompt.includes(spec));
  assert.ok(prompt.includes(path.join(folder, "template.hs")));
});

test("the clean ZIP and the editor use the module imported by each year's visible tests", t => {
  for (const [year, main] of [[2010, "Exam.hs"], [2019, "SOL.hs"], [2020, "Tries.hs"]]) {
    const pack = ["README.txt", "cabal.project", `january${year}.cabal`];
    const { library, paper, folder } = setup(t, year, [
      "template.hs", main, "Types.hs", "HashFunctions.hs", "Examples.hs", "bits.pdf", "TestData.hs",
      ...pack, "january2025.cabal",
    ]);
    mkdirSync(path.join(folder, "test"));
    for (const file of ["Main.hs", "Harness.hs", "Draft.hs"]) writeFileSync(path.join(folder, "test", file), file);
    const starter = haskellStarter(library, paper);
    assert.equal(starter.main, main);
    assert.equal(starter.hasTests, true);
    assert.deepEqual(starter.bundle.map(f => f.name).sort(), [
      "spec.pdf", ...starter.files.map(f => f.name), ...pack, "test/Main.hs", "test/Harness.hs",
    ].sort());
    const work = prepareWork(starter);
    writeFileSync(path.join(work, "test/Main.hs"), "local test edits");
    assert.equal(readWork(starter).changed, false);
    assert.equal(writeWork(starter, main, "my answer"), null);
    rmSync(path.join(work, "test/Harness.hs"));
    prepareWork(starter);
    assert.equal(readWork(starter).text, "my answer");
    assert.equal(readWork(starter).file, path.join(work, main));
    assert.equal(readFileSync(path.join(work, "test/Main.hs"), "utf8"), "local test edits");
    assert.equal(readFileSync(path.join(work, "test/Harness.hs"), "utf8"), "Harness.hs");
    assert.equal(readFileSync(path.join(folder, "test/Main.hs"), "utf8"), "Main.hs");
    rmSync(path.join(work, "test"), { recursive: true });
    symlinkSync(path.join(folder, "test"), path.join(work, "test"));
    assert.throws(() => prepareWork(starter), /test folder/);
  }
});

test("Sudoku keeps all five answer modules editable and separate from tests and solutions", t => {
  const { library, paper, folder } = setup(t, 2026, ["sudoku.cabal", "cabal.project", "Sudoku2026.zip"]);
  const names = ["src/Data/Sudoku.hs", "src/Helpers.hs", "src/BruteSolver.hs", "src/Data/Tri.hs", "src/PencilSolver.hs"];
  for (const name of [...names, "src/Examples.hs", "test/Tests.hs", "test/IC/TestSuite.hs"]) {
    mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    writeFileSync(path.join(folder, name), name);
  }
  const starter = haskellStarter(library, paper);
  assert.equal(starter.hasTests, true);
  assert.deepEqual(starter.editable, names);
  assert.ok(!starter.bundle.some(f => f.name.endsWith(".zip")));
  const dir = prepareWork(starter);
  assert.equal(readWork(starter).changed, false);
  for (const name of names.toReversed()) {
    assert.equal(writeWork(starter, name, "answer " + name, name), null);
    assert.equal(readWork(starter).changed, true);
    assert.match(writeWork(starter, name, "stale", name), /changed elsewhere/);
    assert.equal(readFileSync(path.join(folder, name), "utf8"), name);
  }
  assert.ok(writeWork(starter, "src/Examples.hs", "change", "src/Examples.hs"));
  assert.ok(writeWork(starter, "src/Helpers.hs", "change", "../Skeleton/src/Helpers.hs"));
  prepareWork(starter);
  assert.deepEqual(readWork(starter).modules.map(m => m.text), names.map(n => "answer " + n));
  rmSync(path.join(dir, "src/Data"), { recursive: true });
  symlinkSync(path.join(folder, "src/Data"), path.join(dir, "src/Data"));
  assert.equal(readWork(starter), null);
  assert.throws(() => prepareWork(starter));
});

test("the Sudoku guide is never used as the official mark scheme", () => {
  const prompt = markingPrompt({ course: "Haskell", title: "2026 Haskell January Test", total: 30,
    folder: "/paper", saveTo: "/paper/Marking.typ", questions: "/paper/Q.pdf", solutions: "/paper/S.pdf" });
  assert.match(prompt, /Unofficial worked solutions/);
  assert.match(prompt, /Part V is unmarked/);
  assert.doesNotMatch(prompt, /mark scheme/i);
});
