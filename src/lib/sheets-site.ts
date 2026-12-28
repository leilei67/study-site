import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { allUnits, type Unit } from "./content";
import { addTotals, missing, paperTitle, savePaper, type PaperFile } from "./install-papers";
import { install, type Sheet } from "./install-unit";
import { STUDY_DIR } from "./library";
import { OWN } from "./own-units";
import { tidyPapers } from "./paper-files";

// The website with everyone's problem sheets (study-suite-sheets). To use one on this computer, start the app with SHEETS_SITE=http://localhost:3200/database.
// Only this one is ever asked: a sheet's hints are shown as they come, so a link must not be able to name another.
export const SITE = (process.env.SHEETS_SITE || "https://otis-suite.vercel.app/database").replace(/\/+$/, "");

// Says to the website who you are. Needed only for sheets that are for Imperial.
const PASS = path.join(process.cwd(), ".data", "sheets-pass");
const savedPass = () => (existsSync(PASS) ? readFileSync(PASS, "utf8").trim() : "");

async function ask(address: string, init: { method?: string; pass?: string; seconds?: number } = {}): Promise<Response> {
  const pass = init.pass ?? savedPass();
  try {
    return await fetch(SITE + address, { method: init.method, headers: pass ? { authorization: `Bearer ${pass}` } : {}, cache: "no-store", signal: AbortSignal.timeout((init.seconds ?? 20) * 1000) });
  } catch {
    throw new Error("The sheets website did not answer. Check your internet connection.");
  }
}

/** Every sheet on the website, and the address you are signed in with there. Null when it does not answer. */
export async function catalogue(): Promise<{ email: string | null; sheets: Sheet[] } | null> {
  const reply = await ask("/api/sheets").catch(() => null);
  return reply?.ok ? reply.json() : null;
}

export type PaperCourse = { course: string; papers: number; missing: PaperFile[] };
/** The past papers on the website by course: how many there are, and the files that are not in your library. Null when it does not answer. */
export async function paperCatalogue(): Promise<{ open: boolean; courses: PaperCourse[] } | null> {
  const reply = await ask("/api/papers").catch(() => null);
  if (!reply?.ok) return null;
  const { open, papers } = await reply.json() as { open: boolean; papers: PaperFile[] };
  tidyPapers(STUDY_DIR); // so that a paper you put there yourself counts
  return { open, courses: [...Map.groupBy(papers, (f) => f.course)].map(([course, files]) =>
    ({ course, papers: new Set(files.map((f) => paperTitle(f.name))).size, missing: missing(STUDY_DIR, files) })) };
}

let last: Promise<unknown> = Promise.resolve();
/** Downloads the past papers of a course, or of all of them, that are not in your library yet. One download at a time: the next finds what the last one brought. */
export function getPapers(course?: string): Promise<void> {
  const mine = last.then(() => download(course));
  last = mine.catch(() => {});
  return mine;
}

/** Six files at a time. */
async function download(course?: string) {
  const found = await paperCatalogue();
  if (!found) throw new Error("The sheets website did not answer. Check your internet connection.");
  if (!found.open) throw new Error("Past papers are for people at Imperial. Sign in first.");
  const wanted = found.courses.filter((c) => !course || c.course === course).flatMap((c) => c.missing), queue = [...wanted];
  let failed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      try {
        const reply = await ask(`/papers/${encodeURIComponent(f.course)}/${encodeURIComponent(f.name)}`, { seconds: 180 });
        if (!reply.ok) throw new Error(String(reply.status));
        savePaper(STUDY_DIR, f, new Uint8Array(await reply.arrayBuffer()));
      } catch (e) {
        console.error(`Past paper ${f.course}/${f.name}:`, e);
        failed++;
      }
    }
  }));
  addTotals(STUDY_DIR, wanted);
  if (failed) throw new Error(`${failed} of ${wanted.length} files did not download. Press the button again to get the rest.`);
}

/** Signs the app in, with the pass from a link on the website. */
export async function connect(pass: string) {
  const reply = await ask("/api/pass", { method: "POST", pass });
  if (!reply.ok) throw new Error("That link has run out. Go back to the website and press the button again.");
  mkdirSync(path.dirname(PASS), { recursive: true });
  writeFileSync(PASS, (await reply.json()).pass, { mode: 0o600 });
}

/** Downloads a sheet with its handout, hints and solutions, and puts it on your dashboard. */
export async function getSheet(code: string) {
  if (!/^[A-Z0-9]{2,12}$/.test(code)) throw new Error("That is not a sheet.");
  const reply = await ask(`/api/sheets/${code}`);
  if (reply.status === 403) throw new Error("This sheet is for people at Imperial. Sign in first.");
  if (!reply.ok) throw new Error(`The website does not have ${code}.`);
  const { revision, unit, files } = await reply.json() as { revision: number; unit: Unit; files: string[] };
  if (unit.code !== code) throw new Error("The website sent another sheet.");
  const bodies = await Promise.all(files.map(async (name) => {
    const file = await ask(`/sheets/${code}/${encodeURIComponent(name)}`);
    if (!file.ok) throw new Error(`${name} did not download. Nothing was changed.`);
    return [name, new Uint8Array(await file.arrayBuffer())] as const;
  }));
  install(OWN, unit, revision, new Map(bodies), allUnits());
}
