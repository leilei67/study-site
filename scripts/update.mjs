// Brings this folder to the newest version on GitHub. Your work is in .data and library, which are not part of a version, so they stay as they are.
// The Update button in the app runs this through scripts/start.mjs, because the app must be closed. If the app does not open: npm run update
import { execFileSync } from "node:child_process";
import { constants, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git, isClone, REPO, version } from "./version.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), here = (...p) => path.join(ROOT, ...p);
const DOWNLOADS = process.env.STUDY_UPDATES || `https://codeload.github.com/${REPO}/tar.gz`;
const YOURS = /^(\.data|library|node_modules|\.next|\.git|\.env[^/]*)([\\/]|$)/; // never touched, whatever a version has in it
const LOCK = "package-lock.json";

/** What is in a file, or null when there is none. A link is where it leads. */
function read(file) {
  const found = lstatSync(file, { throwIfNoEntry: false });
  return !found ? null : found.isSymbolicLink() ? Buffer.from(`-> ${readlinkSync(file)}`) : readFileSync(file);
}
const same = (a, b) => { const [x, y] = [read(a), read(b)]; return x && y ? x.equals(y) : x === y; };
function put(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  rmSync(to, { force: true });
  if (lstatSync(from).isSymbolicLink()) symlinkSync(readlinkSync(from), to); else copyFileSync(from, to);
}
const filesIn = (dir, under = "") => readdirSync(path.join(dir, under), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? filesIn(dir, path.join(under, e.name)) : [path.join(under, e.name)]));

/** For a folder made with git clone. Git itself stops when it would replace a file that you changed. */
function byGit(from) {
  const branch = git(ROOT, "branch", "--show-current");
  if (branch !== "main") throw new Error(`This copy is on the branch ${branch || "(none)"}, so it is not updated. Go back with: git switch main`);
  git(ROOT, "fetch", "origin", "main");
  // npm writes this file again on some computers. That is no change of yours, unless package.json changed too.
  if (!git(ROOT, "status", "--porcelain", "--", "package.json")) git(ROOT, "checkout", "HEAD", "--", LOCK);
  git(ROOT, "merge", "--ff-only", "--no-overwrite-ignore", "FETCH_HEAD"); // without this, git replaces files in .data and library without a word
  return { undo: () => git(ROOT, "reset", "--keep", from) };
}

/** For a folder from a zip. Compares it with its own version as GitHub has it, so that it knows which files you changed. */
async function byDownload(from) {
  if (!from) throw new Error("This folder does not say which version it is. Download study-suite again, and copy .data and library into the new folder.");
  const work = mkdtempSync(here(".data", "update-")), saved = path.join(work, "saved"), kept = [], done = [];
  const get = async (ref, name) => {
    const reply = await fetch(`${DOWNLOADS}/${ref}`, { signal: AbortSignal.timeout(180_000) }).catch(() => null), dir = path.join(work, name);
    if (!reply?.ok) throw new Error(reply ? `GitHub answered ${reply.status}. Try again later.` : "GitHub did not answer. Check your internet connection.");
    mkdirSync(dir);
    writeFileSync(`${dir}.tar.gz`, Buffer.from(await reply.arrayBuffer()));
    execFileSync("tar", ["-xzf", `${dir}.tar.gz`, "-C", dir, "--strip-components=1"]);
    return dir;
  };
  const undo = () => {
    for (const f of done) if (read(path.join(saved, f))) put(path.join(saved, f), here(f)); else rmSync(here(f), { force: true });
    rmSync(work, { recursive: true, force: true });
  };
  try {
    const [old, next] = await Promise.all([get(from, "old"), get("refs/heads/main", "new")]);
    const all = [...new Set([...filesIn(old), ...filesIn(next)])].filter((f) => !YOURS.test(f) && f !== "version.txt" && !same(path.join(old, f), path.join(next, f)));
    if (!version(next)) throw new Error("GitHub sent something else. Nothing was changed.");
    const mine = here(".data", "your-changes", new Date().toISOString().slice(0, 19).replaceAll(":", "."));
    for (const f of [...all, "version.txt"]) { // the version last, so that one that was cut short starts again
      const [was, will] = [path.join(old, f), path.join(next, f)];
      if (read(here(f))) {
        if (f !== LOCK && !same(here(f), was) && !same(here(f), will)) { put(here(f), path.join(mine, f)); kept.push(f); }
        put(here(f), path.join(saved, f));
      }
      done.push(f);
      if (read(will)) put(will, here(f)); else rmSync(here(f), { force: true });
    }
    return { kept: kept.length ? { files: kept, in: path.relative(ROOT, mine) } : undefined, undo, tidy: () => rmSync(work, { recursive: true, force: true }) };
  } catch (e) {
    undo();
    throw e;
  }
}

async function update() {
  const from = version(ROOT), lock = read(here(LOCK)), database = here(".data", "pglite");
  // A new version may add to the database, so there is always a copy from before. It costs no space on a Mac.
  if (existsSync(database)) {
    rmSync(here(".data", "before-update"), { recursive: true, force: true });
    cpSync(database, here(".data", "before-update", "pglite"), { recursive: true, mode: constants.COPYFILE_FICLONE });
  }
  const change = isClone(ROOT) ? byGit(from) : await byDownload(from), now = read(here(LOCK));
  try {
    if (!(lock && now?.equals(lock))) {
      execFileSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"], shell: process.platform === "win32" });
      if (now) writeFileSync(here(LOCK), now);
    }
  } catch {
    change.undo();
    throw new Error("npm could not get the packages that the new version needs, so your old version is back. Check your internet connection and try again.");
  }
  change.tidy?.();
  return { from, to: version(ROOT), kept: change.kept };
}

let result;
try {
  if (!process.argv.includes("--closed") && await fetch("http://127.0.0.1:3100").then(() => true, () => false)) throw new Error("study-suite is open. Press Update in it, or close it first.");
  mkdirSync(here(".data"), { recursive: true });
  console.log("Updating study-suite…");
  result = await update();
  console.log(result.from === result.to ? "This is the newest version already." : "Updated.");
} catch (e) {
  result = { error: String(e.stderr || e.message).trim() };
  console.error(`Not updated. ${result.error}`);
  process.exitCode = 1;
}
if (existsSync(here(".data"))) writeFileSync(here(".data", "update.json"), JSON.stringify({ at: Date.now(), ...result }));
