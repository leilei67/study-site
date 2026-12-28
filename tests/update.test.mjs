// Updates made-up copies of the app, from a zip and from git clone, and checks that nobody's work goes missing.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { SCHEMA_SQL } from "../src/lib/schema.ts";
import { newerThan } from "../src/lib/update-feed.ts";

const APP = path.dirname(import.meta.dirname), tmp = mkdtempSync(path.join(tmpdir(), "update-test-")), origin = path.join(tmp, "origin");
const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com", GIT_CONFIG_GLOBAL: "/dev/null" };
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const write = (dir, files) => { for (const [f, text] of Object.entries(files)) if (text === null) rmSync(path.join(dir, f)); else { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), text); } };
const text = (dir, f) => (existsSync(path.join(dir, f)) ? readFileSync(path.join(dir, f), "utf8") : null);
const YOURS = { ".data/pglite/base": "points", ".data/uploads/photo": "photo", ".env.local": "NAME=me", "library/PPQs/Analysis/2025/Marking.typ": "Mark: 31/40", "library/notes.txt": "mine" };
const pack = (name, dependencies) => ({ "package.json": JSON.stringify({ name: "x", version: name, dependencies }), "package-lock.json": JSON.stringify({ name: "x", version: name, lockfileVersion: 3, packages: { "": { name: "x", version: name, dependencies } } }) });
const commit = (files) => { write(origin, files); git(origin, "add", "-Af"); git(origin, "commit", "-qm", "change"); return git(origin, "rev-parse", "HEAD"); };
let server, down = false, first;

before(async () => {
  mkdirSync(origin);
  git(origin, "init", "-qb", "main");
  for (const f of ["scripts/update.mjs", "scripts/version.mjs", ".gitattributes", "version.txt"]) cpSync(path.join(APP, f), path.join(origin, f), { recursive: true });
  mkdirSync(path.join(origin, ".claude"));
  symlinkSync("../src", path.join(origin, ".claude/link"));
  first = commit({ ...pack("1"), ".gitignore": "/.data\n/library\n.env*\nnode_modules\n", "src/page": "old", "src/gone": "old", "src/yours": "old", "src/calm": "old" });
  server = createServer((ask, reply) => {
    if (down) return reply.writeHead(503).end();
    reply.end(execFileSync("git", ["archive", "--format=tar.gz", "--prefix=study-site/", ask.url.slice(1).replace("refs/heads/", "")], { cwd: origin, env, maxBuffer: 1e8 }));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
});
after(() => { server.close(); rmSync(tmp, { recursive: true, force: true }); });

function copy(kind, name) {
  const dir = path.join(tmp, name);
  if (kind === "clone") git(tmp, "clone", "-q", origin, name);
  else { mkdirSync(dir); execFileSync("tar", ["-xz", "-C", dir, "--strip-components=1"], { input: execFileSync("git", ["archive", "--format=tar.gz", "--prefix=x/", "main"], { cwd: origin }) }); }
  write(dir, YOURS);
  return dir;
}
const update = (dir) => new Promise((done) => execFile(process.execPath, ["scripts/update.mjs", "--closed"], { cwd: dir, env: { ...env, STUDY_UPDATES: `http://127.0.0.1:${server.address().port}` } }, () => done(JSON.parse(text(dir, ".data/update.json")))));
const keepsYours = (dir) => { for (const [f, was] of Object.entries(YOURS)) assert.equal(text(dir, f), was, f); };

test("an update brings the new version and leaves your work, your settings and your changes", async () => {
  const [zip, clone, late] = [copy("zip", "zip"), copy("clone", "clone"), copy("zip", "late")];
  write(zip, { "src/yours": "changed by me", "src/calm": "changed by me" });
  write(clone, { "src/calm": "changed by me", "package-lock.json": "written again by npm" });
  // The new version has a file where your papers are. It must not get there.
  const second = commit({ ...pack("2"), "src/page": "new", "src/gone": null, "src/added": "new", "src/yours": "new", "library/notes.txt": "not yours" });
  const [a, b] = await Promise.all([update(zip), update(clone)]);
  assert.deepEqual([a.error, a.from, a.to], [undefined, first, second]);
  assert.deepEqual([text(zip, "src/page"), text(zip, "src/gone"), text(zip, "src/added"), text(zip, "src/yours"), text(zip, "src/calm")], ["new", null, "new", "new", "changed by me"]);
  assert.deepEqual(a.kept.files, ["src/yours"]);
  assert.equal(text(zip, path.join(a.kept.in, "src/yours")), "changed by me");
  assert.equal(text(zip, "version.txt").trim(), second);
  keepsYours(zip);
  assert.equal(text(zip, ".data/before-update/pglite/base"), "points");
  assert.deepEqual(readdirSync(path.join(zip, ".data")).filter((f) => f.startsWith("update-")), [], "nothing is left lying about");

  assert.match(b.error, /library\/notes\.txt/, "git stops when it would replace a file of yours");
  assert.equal(text(clone, "src/page"), "old");
  keepsYours(clone);
  const third = commit({ "library/notes.txt": null });
  const c = await update(clone);
  assert.deepEqual([c.error, c.to, text(clone, "src/page"), text(clone, "src/calm")], [undefined, third, "new", "changed by me"]);
  assert.equal(JSON.parse(text(clone, "package-lock.json")).version, "2");
  keepsYours(clone);
  assert.deepEqual([(await update(clone)).to, text(clone, "src/page")], [third, "new"], "twice does no harm");

  down = true;
  assert.match((await update(late)).error, /503/);
  down = false;
  assert.deepEqual([text(late, "src/page"), text(late, "version.txt").trim()], ["old", first]);
  keepsYours(late);
});

test("when the new packages do not install, the old version comes back", async () => {
  const [zip, clone] = [copy("zip", "zip2"), copy("clone", "clone2")], was = text(zip, "version.txt").trim();
  commit({ ...pack("9", { nope: "file:./nope.tgz" }), "src/page": "broken", "src/extra": "broken" });
  for (const [dir, result] of [[zip, await update(zip)], [clone, await update(clone)]]) {
    assert.match(result.error, /your old version is back/);
    assert.deepEqual([text(dir, "src/page"), text(dir, "src/extra"), JSON.parse(text(dir, "package.json")).version], ["new", null, "2"]);
    keepsYours(dir);
  }
  assert.equal(text(zip, "version.txt").trim(), was);
  assert.equal(git(clone, "status", "--porcelain"), "");
});

test("the app reads what is new from GitHub's list", () => {
  const entry = (c, title) => `<entry>\n <id>tag:github.com,2008:Grit::Commit/${c.repeat(40)}</id>\n <title>\n  ${title}\n </title></entry>`, feed = `<feed><title>Recent</title>${entry("c", "Sheets &amp; papers &lt;3")}${entry("b", "Two")}${entry("a", "One")}</feed>`;
  assert.deepEqual(newerThan(feed, "a".repeat(40)), { newest: "c".repeat(40), titles: ["Sheets & papers <3", "Two"] });
  assert.deepEqual(newerThan(feed, "c".repeat(40)).titles, []);
  assert.equal(newerThan(feed, "f".repeat(40)).titles.length, 3, "a version older than the list");
  assert.equal(newerThan("<html>", "a".repeat(40)), null);
});

test("a new version can only add to people's databases", () => {
  for (const line of SCHEMA_SQL) {
    assert.match(line, /^(CREATE TABLE IF NOT EXISTS|CREATE (UNIQUE )?INDEX IF NOT EXISTS|ALTER TABLE \w+ ADD COLUMN IF NOT EXISTS) [^;]+$/, line);
    if (line.startsWith("ALTER")) assert.ok(!/NOT NULL/.test(line) || /DEFAULT/.test(line), `${line}: rows that are there already need a DEFAULT`);
  }
});
