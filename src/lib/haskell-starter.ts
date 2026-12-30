import { lstatSync } from "node:fs";
import path from "node:path";
import { paperFile } from "./paper-files.ts";

// Imperial's January archive. The first filename is the student's starting point.
// Only include supplied files, even if an attempt or GHC output is saved beside them.
const tests: Record<string, [string, string, ...string[]]> = {
  2009: ["Binary Decision Diagrams", "template.hs"],
  2010: ["Suffix Trees", "template.hs"],
  2011: ["Polymorphic Type Inference", "template.hs"],
  2012: ["Labelled Transition Systems", "template.hs"],
  2013: ["Binomial Heaps", "template.hs"],
  2014: ["Regular Expressions and Finite Automata", "template.hs"],
  2015: ["Functions, Procedures and Memoisation", "template.hs"],
  2016: ["XML and XSL Transformations", "template.hs", "filmTable.html", "composerList.html"],
  2017: ["Decision Trees", "template.hs"],
  2018: ["Constant Propagation", "template.hs"],
  2019: ["SAT Solving", "template.hs", "Types.hs", "TestData.hs"],
  2020: ["Hash Array Mapped Tries", "template.hs", "Types.hs", "HashFunctions.hs", "Examples.hs", "bits.pdf"],
  2021: ["Graph Colouring and Register Allocation", "Alloc.hs", "Types.hs", "Examples.hs"],
  2022: ["Supercombinators", "SC.hs", "Types.hs", "Examples.hs"],
  2023: ["Cryptic Clue Solving", "Solver.hs", "Types.hs", "Examples.hs", "Clues.hs", "WordData.hs", "thesaurus.txt"],
  2024: ["Symbolic Integration", "Int.hs", "Types.hs", "Examples.hs", "Utilities.hs"],
  2025: ["Recursive-Descent Parsing", "Parser.hs", "Types.hs", "Examples.hs", "Lexer.hs"],
  2026: ["Sudoku Solving", "src/Data/Sudoku.hs", "src/Helpers.hs", "src/BruteSolver.hs",
    "src/Data/Tri.hs", "src/PencilSolver.hs", "src/Examples.hs"],
};

export function haskellStarter(library: string, paper: { course: string; title: string }) {
  if (paper.course !== "Haskell") return null;
  const year = /^(\d{4}) Haskell January Test$/.exec(paper.title)?.[1];
  if (!year || !tests[year]) return null;
  const [topic, original, ...helpers] = tests[year];
  const root = path.resolve(library), spec = paperFile(root, paper, paper.title + " - Questions.pdf"), folder = paperFile(root, paper, "Skeleton");
  const regular = (file: string) => lstatSync(file, { throwIfNoEntry: false })?.isFile();
  if (!regular(spec) || !lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return null;
  // Project Haskell names the older templates after the module imported by the tests.
  // Keep supporting libraries that only have Imperial's original template.hs.
  const moduleFile = year === "2019" ? "SOL.hs" : year === "2020" ? "Tries.hs" : "Exam.hs";
  const main = original === "template.hs" && regular(path.join(folder, moduleFile)) ? moduleFile : original;
  const entry = (name: string) => ({ name, path: path.join(folder, name) });
  const files = [main, ...helpers].map(entry);
  const testDir = lstatSync(path.join(folder, "test"), { throwIfNoEntry: false });
  const sudoku = year === "2026";
  const editable = sudoku ? files.filter(f => f.name !== "src/Examples.hs").map(f => f.name) : [main];
  const testFiles = sudoku ? ["test/Tests.hs", "test/IC/TestSuite.hs", "sudoku.cabal", "cabal.project"].map(entry)
    : testDir?.isDirectory() && main !== "template.hs"
    ? ["test/Main.hs", "test/Harness.hs", "cabal.project", `january${year}.cabal`, "README.txt"].map(entry)
    : [];
  const bundle = [{ name: "spec.pdf", path: spec }, ...files, ...testFiles];
  const missing = bundle.filter(f => {
    let dir = folder;
    for (const part of f.name.split("/").slice(0, -1)) {
      dir = path.join(dir, part);
      if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return true;
    }
    return !regular(f.path);
  }).map(f => f.name);
  return { year, topic, spec, main, editable, files, bundle, hasTests: testFiles.length > 0 && !missing.length, missing };
}
