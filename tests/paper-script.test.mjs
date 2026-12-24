import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { saveScript } from "../src/lib/paper-script.ts";

test("scripts keep the original PDF, refuse overwrites and leave no temporary files", async t => {
  const dir = await mkdtemp(path.join(tmpdir(), "script-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const name = "January Test - My answers.pdf";
  const dest = path.join(dir, name);
  const pdf = text => new File([text], "answers.pdf", { type: "application/pdf" });
  assert.ok(await saveScript([], dest, 0));
  assert.ok(await saveScript([pdf("bad")], dest, 0));
  assert.ok(await saveScript([pdf("%PDF-1"), pdf("%PDF-2")], dest, 0));
  assert.ok(await saveScript([pdf("%PDF-1")], dest, 45));
  assert.deepEqual(await readdir(dir), []);
  assert.equal(await saveScript([pdf("%PDF-1")], dest, 0), null);
  assert.match(await saveScript([pdf("%PDF-2")], dest, 0), /already saved/);
  assert.equal(await readFile(dest, "utf8"), "%PDF-1");
  assert.deepEqual(await readdir(dir), [name]);
});
