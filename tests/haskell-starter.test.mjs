import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { haskellStarter } from "../src/lib/haskell-starter.ts";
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
