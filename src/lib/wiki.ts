import "server-only";
import path from "node:path";
import { ownUnits } from "./own-units";
import { readJson } from "./read-json";

// The module wiki, built by scripts/build-wiki.py from wiki/ (the OTIS unit wiki's page format).
// A module is a course; its submodules are its units.
export type WikiModule = {
  slug: string; subject: string; title: string; icon: string; classification: string; stub: boolean;
  description: string; units: string[]; html: string;
};
export type Wiki = { home: string; subjects: { letter: string; name: string }[]; pages: WikiModule[] };

const EMPTY: Wiki = { home: "", subjects: [], pages: [] };

/** The wiki, with the units made on this Mac on the page of their course. */
export function getWiki(): Wiki {
  const wiki = readWiki(), filed = new Set(wiki.pages.flatMap((m) => m.units));
  const own = ownUnits().filter((u) => !filed.has(u.code));
  return own.length ? { ...wiki, pages: wiki.pages.map((m) => ({ ...m, units: [...m.units, ...own.filter((u) => u.book === m.title).map((u) => u.code)] })) } : wiki;
}

const readWiki = () => readJson<Wiki>(path.join(process.cwd(), "content", "wiki.json")) ?? EMPTY;

/** The module a unit (submodule) belongs to. */
export function moduleOf(unit: string): WikiModule | undefined {
  return getWiki().pages.find((m) => m.units.includes(unit));
}

export const moduleHref = (m: WikiModule) => `/wiki/${m.subject}/${m.slug}`;
