import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { install, stateOf } from "../src/lib/install-unit.ts";
import { ownUnits } from "../src/lib/own-units.ts";

const unit = (code, problems, more = {}) => ({ code, updated: "2026-12-01", examples: [], problems: problems.map((code) => ({ code })), ...more });
const files = (...names) => new Map(names.map((name) => [name, Buffer.from(name)]));
const folder = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "install-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "units");
};

test("a sheet is added, and an update replaces it but keeps the page of a problem that is gone", (t) => {
  const dir = folder(t);
  install(dir, unit("ZZ1", ["ZA", "ZB"]), 1, files("ZZ1.pdf", "ZZ1.svg", "ZZ1-old.svg"), []);
  assert.deepEqual(readdirSync(dir).sort(), ["ZZ1-old.svg", "ZZ1.json", "ZZ1.pdf", "ZZ1.svg"]);
  writeFileSync(path.join(dir, "ZZ10.pdf"), "another unit");
  install(dir, unit("ZZ1", ["ZB", "ZC"]), 2, files("ZZ1.pdf", "ZZ1-new.svg"), ownUnits(dir));
  assert.deepEqual(readdirSync(dir).sort(), ["ZZ1-new.svg", "ZZ1.json", "ZZ1.pdf", "ZZ10.pdf"]);
  install(dir, unit("ZZ1", ["ZC"]), 3, files("ZZ1.pdf"), ownUnits(dir));
  const now = JSON.parse(readFileSync(path.join(dir, "ZZ1.json"), "utf8"));
  assert.equal(now.sheetRevision, 3);
  assert.deepEqual([now.problems, now.archivedProblems], [[{ code: "ZC" }], [{ code: "ZA" }, { code: "ZB" }]]);
});

test("a sheet that would clash or that is not one changes nothing", (t) => {
  const dir = folder(t), others = [unit("ZZ2", ["ZB"])];
  assert.throws(() => install(dir, unit("ZZ1", ["ZA", "ZB"]), 1, files("ZZ1.pdf"), others), /ZZ2 already uses ZB/);
  for (const name of ["../x.pdf", "ZZ2.pdf", "ZZ1.json", "ZZ1.html", "ZZ1-a/b.svg", "ZZ1.pdf\n"]) assert.throws(() => install(dir, unit("ZZ1", ["ZA"]), 1, files(name), []), /not part of ZZ1/, name);
  assert.throws(() => install(dir, unit("../../x", ["ZA"]), 1, files(), []), /not a sheet/);
  assert.throws(() => readdirSync(dir), "the folder was not even made");
});

test("what can be done with a sheet", () => {
  const sheet = { code: "ZZ1", access: "public", updated: "2026-12-01", revision: 2, open: true }, got = (sheetRevision) => ({ ...unit("ZZ1", []), sheetRevision });
  assert.equal(stateOf(sheet, undefined, null), "add");
  assert.equal(stateOf(sheet, got(1), null), "update");
  assert.equal(stateOf(sheet, got(2), null), "have");
  assert.equal(stateOf(sheet, unit("ZZ1", []), null), "mine", "a unit made on this Mac is never replaced");
  assert.equal(stateOf(sheet, undefined, unit("ZZ1", [])), "have", "it came with the app");
  assert.equal(stateOf({ ...sheet, updated: "2026-12-02" }, undefined, unit("ZZ1", [])), "add");
  assert.equal(stateOf({ ...sheet, access: "imperial" }, undefined, unit("ZZ1", [])), "add", "the app's copy has no answers");
  assert.equal(stateOf({ ...sheet, access: "imperial", open: false }, undefined, null), "shut");
});
