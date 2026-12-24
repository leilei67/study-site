import "server-only";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// The module wiki, built by scripts/build-wiki.py from wiki/ (the OTIS unit wiki's page format).
// A module is a course; its submodules are its units.
export type WikiModule = {
  slug: string; subject: string; title: string; icon: string; classification: string; stub: boolean;
  description: string; units: string[]; html: string;
};
export type Wiki = { home: string; subjects: { letter: string; name: string }[]; pages: WikiModule[] };

const EMPTY: Wiki = { home: "", subjects: [], pages: [] };
let cached: Wiki | undefined;

export function getWiki(): Wiki {
  if (cached && process.env.NODE_ENV === "production") return cached;
  const p = path.join(process.cwd(), "content", "wiki.json");
  cached = existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Wiki) : EMPTY;
  return cached;
}

/** The module a unit (submodule) belongs to. */
export function moduleOf(unit: string): WikiModule | undefined {
  return getWiki().pages.find((m) => m.units.includes(unit));
}

export const moduleHref = (m: WikiModule) => `/wiki/${m.subject}/${m.slug}`;
