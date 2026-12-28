import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { ownFile, ownUnits, withOwn } from "../src/lib/own-units.ts";

const index = JSON.parse(readFileSync(new URL("../content/index.json", import.meta.url), "utf8"));
const unit = (code, book) => ({ code, mode: "uni", title: "Mine", book, chapter: null, chapterTitle: "Sheet 9 · Mine", target: [2, 5], total: 5, examples: [], problems: [{ code: code + "A", required: true }, { code: code + "B", required: false }] });
const codes = (i) => i.books.flatMap((b) => b.chapters.flatMap((c) => c.units.map((u) => u.code)));
const folder = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "own-units-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("your own units join the app's: in their course, in a new course, or in place of one with the same code", () => {
  const before = structuredClone(index), all = withOwn(index, [unit("ZZ1", "Analysis"), unit("ZZ2", "Groups"), unit("A07", "Analysis")]);
  assert.deepEqual(index, before, "the app's index is left alone");
  assert.deepEqual(codes(all).sort(), [...codes(index), "ZZ1", "ZZ2"].sort());
  const mine = (title) => all.books.find((b) => b.title === title).chapters.flatMap((c) => c.units);
  assert.deepEqual(mine("Groups"), [{ code: "ZZ2", mode: "uni", title: "Mine", target: [2, 5], total: 5, problems: 2, required: 1 }]);
  assert.equal(mine("Analysis").find((u) => u.code === "A07").title, "Mine");
  assert.ok(all.books.findIndex((b) => b.title === "Groups") < all.books.findIndex((b) => b.title === "USACO Bronze"), "a new course stands with the university courses");
  assert.equal(withOwn(index, []), index);
});

test("only a unit's own files can be read, and a folder that is not there means no units", (t) => {
  const dir = folder(t);
  for (const name of ["ZZ1.json", "ZZ1.svg", "ZZ1-fig.svg", "notes.json", "ZZ1.txt"]) writeFileSync(path.join(dir, name), JSON.stringify(unit("ZZ1", "Analysis")));
  assert.deepEqual(ownUnits(dir).map((u) => u.code), ["ZZ1"]);
  assert.equal(ownFile("ZZ1-fig.svg", dir), path.join(dir, "ZZ1-fig.svg"));
  for (const name of ["../ZZ1.json", "ZZ1.txt", "notes.json", "ZZ2.json", "ZZ1-../x.svg"]) assert.equal(ownFile(name, dir), null, name);
  assert.deepEqual(ownUnits(path.join(dir, "none")), []);
});

test("the handout builder accepts the example, and names what is wrong in a bad one", (t) => {
  const skill = path.join(import.meta.dirname, "../skills/uni-handouts"), dir = folder(t);
  const check = (where) => spawnSync("python3", [path.join(skill, "build.py"), "--check", where], { encoding: "utf8" });
  if (check(skill).error) return t.skip("python3 is not installed");
  const good = check(path.join(skill, "example"));
  assert.equal(good.status, 0, good.stderr);
  const source = readFileSync(path.join(skill, "example/content.py"), "utf8");
  writeFileSync(path.join(dir, "content.py"), source.replace("target=[13, 13]", "target=[12, 13]").replace('code="EX01"', 'code="EXSUM"'));
  const bad = check(dir);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /EXSUM: used more than once[^]*add up to 13, but the target is 12/);
});
