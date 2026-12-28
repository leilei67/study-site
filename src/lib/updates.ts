import "server-only";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { git, isClone, REPO, version } from "../../scripts/version.mjs";
import { newerThan } from "./update-feed";

// Updating the app itself. scripts/start.mjs does it, so there is no button when the app was started another way.
const ROOT = process.cwd();
export const canUpdate = !!process.env.STUDY_STARTER;

type Last = { at: number; error?: string; from?: string; to?: string; kept?: { files: string[]; in: string } };
/** How the last update went. */
export function lastUpdate(): Last | null {
  const file = path.join(ROOT, ".data", "update.json");
  try { return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; } catch { return null; }
}

/** Closes the app, updates it and opens it again. */
export const askForUpdate = () => writeFileSync(path.join(ROOT, ".data", "update-wanted"), "");

let asked: { at: number; have: string; news: Promise<string[] | null> } | null = null;
/** What is new on GitHub since your version, newest first. Null when GitHub does not answer. Asks again after `minutes`. */
export async function news(minutes: number): Promise<string[] | null> {
  const have = version(ROOT);
  if (!have) return null;
  if (asked?.have !== have || Date.now() - asked.at > minutes * 60_000) asked = { at: Date.now(), have, news: ask(have) };
  const found = await asked.news;
  if (!found) asked = null;
  return found;
}

async function ask(have: string): Promise<string[] | null> {
  const reply = await fetch(`https://github.com/${REPO}/commits/main.atom`, { cache: "no-store", signal: AbortSignal.timeout(4000) }).catch(() => null);
  if (!reply?.ok) return null;
  const found = newerThan(await reply.text(), have);
  if (found?.titles.length && isClone(ROOT)) try {
    git(ROOT, "merge-base", "--is-ancestor", found.newest, "HEAD"); // your copy is ahead of GitHub
    return [];
  } catch { /* it is not */ }
  return found && found.titles;
}
