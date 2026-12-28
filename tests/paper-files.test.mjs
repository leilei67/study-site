import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { tidyPapers } from "../src/lib/paper-files.ts";

function library(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), "tidy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
}
const all = (root) => Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => path.join(f.parentPath, f.name)).sort().map((f) => [path.relative(root, f), readFileSync(f, "utf8")]));

test("everything about a paper moves into its folder, and the old folders go", (t) => {
  const root = library(t, {
    "PPQs/Analysis/2021 01 January Test - Questions.pdf": "q", "PPQs/Analysis/2021 01 January Test - Solutions.pdf": "s", "PPQs/Analysis/2021 01 January Test - My answers.pdf": "a",
    "PPQs/Analysis/2025 May Exam.pdf": "no role in the name",
    "Marking/Analysis/2021 01 January Test.md": "old report", "Marking/Analysis/2021 01 January Test.typ": "report", "Marking/.DS_Store": "",
    "Upsolved/Analysis/2021 01 January Test.txt": "Mark: 40/40", "Reflections/Analysis/2021 01 January Test.typ": "reflection",
    "PPQs/Haskell/2023 Haskell January Test - Questions.pdf": "h", "PPQs/Haskell/Skeletons/2023/Solver.hs": "clean", "PPQs/Haskell/My work/2023/Solver.hs": "mine", "PPQs/Haskell/My work/.DS_Store": "",
    "Problem sheets/Analysis/Sheet 5 - Questions.pdf": "sheet", "Notes/Analysis/Notes.pdf": "notes",
  });
  const day = statSync(path.join(root, "Marking/Analysis/2021 01 January Test.typ")).birthtimeMs;
  tidyPapers(root);
  const paper = "PPQs/Analysis/2021 01 January Test", haskell = "PPQs/Haskell/2023 Haskell January Test";
  const tidy = {
    [`${paper}/2021 01 January Test - Questions.pdf`]: "q", [`${paper}/2021 01 January Test - Solutions.pdf`]: "s", [`${paper}/2021 01 January Test - My answers.pdf`]: "a",
    [`${paper}/Marking.md`]: "old report", [`${paper}/Marking.typ`]: "report", [`${paper}/Upsolved.txt`]: "Mark: 40/40", [`${paper}/Reflection.typ`]: "reflection",
    "PPQs/Analysis/2025 May Exam/2025 May Exam.pdf": "no role in the name",
    [`${haskell}/2023 Haskell January Test - Questions.pdf`]: "h", [`${haskell}/Skeleton/Solver.hs`]: "clean", [`${haskell}/My work/Solver.hs`]: "mine",
    "Problem sheets/Analysis/Sheet 5 - Questions.pdf": "sheet", "Notes/Analysis/Notes.pdf": "notes",
  };
  assert.deepEqual(all(root), Object.fromEntries(Object.entries(tidy).sort(([a], [b]) => (a < b ? -1 : 1))));
  assert.deepEqual(readdirSync(root).sort(), ["Notes", "PPQs", "Problem sheets"]);
  assert.deepEqual(readdirSync(path.join(root, "PPQs/Haskell")), ["2023 Haskell January Test"]);
  assert.equal(statSync(path.join(root, paper, "Marking.typ")).birthtimeMs, day); // the day it was marked
  tidyPapers(root);
  assert.deepEqual(all(root), Object.fromEntries(Object.entries(tidy).sort(([a], [b]) => (a < b ? -1 : 1))));
});

test("a file that the paper has already is never replaced, and a download that is not finished stays", (t) => {
  const files = {
    "Marking/Analysis/2021.typ": "loose", "PPQs/Analysis/2021 - My answers.pdf": "loose", "PPQs/Analysis/2021/2021 - My answers.pdf": "mine", "PPQs/Analysis/2021/Marking.typ": "mine",
    "PPQs/Analysis/2022 - Questions.pdf.crdownload": "half", "PPQs/Haskell/2023 Haskell January Test/My work/Solver.hs": "mine", "PPQs/Haskell/My work/2023/Solver.hs": "loose",
  };
  const root = library(t, files);
  tidyPapers(root);
  assert.deepEqual(all(root), files);
});

test("without a library nothing is made", (t) => {
  const root = path.join(library(t, {}), "library");
  tidyPapers(root);
  assert.ok(!existsSync(root));
});
