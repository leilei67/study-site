import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { haskellStarter } from "../src/lib/haskell-starter.ts";
import { prepareWork, readWork, writeWork } from "../src/lib/haskell-work.ts";
import { markingPrompt } from "../src/lib/paper-marking.ts";

function setup(t) {
  const library = mkdtempSync(path.join(tmpdir(), "haskell-work-"));
  t.after(() => rmSync(library, { recursive: true, force: true }));
  const paper = { course: "Haskell", title: "2025 Haskell January Test" };
  const dir = path.join(library, "PPQs", "Haskell", paper.title), folder = path.join(dir, "Skeleton");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(dir, paper.title + " - Questions.pdf"), "%PDF-test");
  for (const name of ["Parser.hs", "Lexer.hs", "Types.hs", "Examples.hs"]) writeFileSync(path.join(folder, name), name);
  return haskellStarter(library, paper);
}

test("reopening keeps edits, restores missing helpers and leaves the original spec and code alone", t => {
  const starter = setup(t);
  assert.equal(readWork(starter), null);
  const dir = prepareWork(starter);
  const original = readWork(starter);
  assert.equal(original.changed, false);
  assert.equal(writeWork(starter, original.text, "my parser"), null);
  writeFileSync(path.join(dir, "spec.pdf"), "annotated");
  rmSync(path.join(dir, "Lexer.hs"));
  prepareWork(starter);
  assert.equal(readWork(starter).text, "my parser");
  assert.equal(readWork(starter).changed, true);
  assert.equal(readFileSync(path.join(dir, "Lexer.hs"), "utf8"), "Lexer.hs");
  assert.equal(readFileSync(starter.spec, "utf8"), "%PDF-test");
  assert.equal(readFileSync(starter.files[0].path, "utf8"), "Parser.hs");
  assert.equal(readFileSync(path.join(dir, "spec.pdf"), "utf8"), "annotated");
});

test("external changes refresh the marking path and stale browser drafts cannot overwrite them", t => {
  const starter = setup(t);
  const folder = prepareWork(starter);
  const work = readWork(starter);
  writeFileSync(path.join(folder, "Lexer.hs"), "updated helper");
  assert.equal(readWork(starter).changed, true);
  writeFileSync(work.file, "external edit");
  assert.match(writeWork(starter, work.text, "stale"), /changed elsewhere/);
  assert.equal(readWork(starter).text, "external edit");
  const prompt = markingPrompt({ course: "Haskell", title: "2025 Haskell January Test", total: 30, folder: path.dirname(folder),
    questions: starter.spec, skeleton: starter.files[0].path, code: work.file, saveTo: "/marks.typ" });
  assert.ok(prompt.includes("My answers: " + work.file));
  assert.ok(prompt.includes(starter.files[0].path));
  assert.doesNotMatch(prompt, /My answers.pdf|Save a copy of my script/);
});

test("a link back to a clean file or folder is never used as a working copy", t => {
  const starter = setup(t);
  const folder = prepareWork(starter);
  const { file } = readWork(starter);
  rmSync(file);
  symlinkSync(starter.files[0].path, file);
  assert.equal(readWork(starter), null);
  assert.ok(writeWork(starter, "Parser.hs", "overwrite"));
  assert.throws(() => prepareWork(starter));
  rmSync(folder, { recursive: true });
  symlinkSync(path.dirname(starter.files[0].path), folder);
  assert.equal(readWork(starter), null);
  assert.throws(() => prepareWork(starter));
  assert.equal(readFileSync(starter.files[0].path, "utf8"), "Parser.hs");
});
