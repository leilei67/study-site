import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { readJson } from "../src/lib/read-json.ts";

test("a file is parsed once, and again after it has changed", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "read-json-")), file = path.join(dir, "unit.json");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(readJson(file), null);
  writeFileSync(file, '{"n":1}');
  const first = readJson(file);
  assert.deepEqual(first, { n: 1 });
  assert.equal(readJson(file), first);
  writeFileSync(file, '{"n":2}'); // the same size, so only the time tells
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  assert.deepEqual(readJson(file), { n: 2 });
  rmSync(file);
  assert.equal(readJson(file), null);
});
