// Which version of study-suite is in this folder. For the app (src/lib/updates.ts) and for scripts/update.mjs.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const REPO = "leilei67/study-site";

/** @param {string} root @param {string[]} args */
export const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } }).trim();

/** Whether the folder was made with git clone. Otherwise it is a zip from GitHub. @param {string} root */
export const isClone = (root) => existsSync(path.join(root, ".git"));

/** The version as a commit, or null when the folder does not say. GitHub writes it into version.txt of every zip (.gitattributes). @param {string} root */
export function version(root) {
  try {
    const found = isClone(root) ? git(root, "rev-parse", "HEAD") : readFileSync(path.join(root, "version.txt"), "utf8").trim();
    return /^[0-9a-f]{40}$/.test(found) ? found : null;
  } catch {
    return null;
  }
}
