import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Unit } from "./content";

/** A sheet as the sheets website lists it. */
export type Sheet = {
  code: string; title: string; subject: string; mode: "uni" | "nonuni"; problems: number; target: number; total: number;
  updated: string; revision: number; access: "public" | "imperial"; open: boolean;
};
export type State = "add" | "update" | "have" | "mine" | "shut";

/** What can be done with a sheet here. `own` is the copy in .data/units and `bundled` the one that came with the app. */
export function stateOf(s: Sheet, own: Unit | undefined, bundled: Unit | null): State {
  if (own && own.sheetRevision === undefined) return "mine"; // made on this Mac, so it is not replaced
  if (own ? own.sheetRevision === s.revision : bundled && s.access === "public" && bundled.updated >= s.updated) return "have";
  return !s.open ? "shut" : own ? "update" : "add"; // the app comes without the answers to Imperial's sheets, so those can be added
}

const PARTS = [["problems", "archivedProblems"], ["examples", "archivedExamples"]] as const;
const codesIn = (u: Unit) => PARTS.flatMap((names) => names.flatMap((name) => (u[name] ?? []).map((p) => p.code)));

/**
 * Puts a sheet from the website in .data/units, as build.py --install does with one made here. `units` are all the units on the site now.
 * Work is kept by problem code: a problem that is gone from the sheet keeps its page, and a code that another unit uses is refused.
 */
export function install(dir: string, got: Unit, revision: number, files: Map<string, Uint8Array>, units: Unit[]) {
  const code = got.code, unit: Unit = { ...got, sheetRevision: revision }, now = new Set(codesIn(unit));
  if (!/^[A-Z0-9]{2,12}$/.test(code)) throw new Error("The website sent something that is not a sheet.");
  const mine = new RegExp(`^${code}(\\.(pdf|svg|png)|-[\\w-]+\\.svg)$`);
  for (const name of files.keys()) if (!mine.test(name)) throw new Error(`The website sent a file that is not part of ${code}.`);
  for (const other of units) {
    const taken = other.code === code ? [] : codesIn(other).filter((c) => now.has(c));
    if (taken.length) throw new Error(`Your unit ${other.code} already uses ${taken.join(", ")}, so ${code} was not added.`);
  }
  const before = units.find((u) => u.code === code);
  for (const [part, archive] of PARTS) {
    const gone = [...(before?.[archive] ?? []), ...(before?.[part] ?? [])].filter((p) => !now.has(p.code));
    if (gone.length) Object.assign(unit, { [archive]: [...(unit[archive] ?? []), ...gone] });
  }
  mkdirSync(dir, { recursive: true });
  const put = (name: string, body: string | Uint8Array) => { // never half a file
    writeFileSync(path.join(dir, `${name}.part`), body);
    renameSync(path.join(dir, `${name}.part`), path.join(dir, name));
  };
  for (const [name, bytes] of files) put(name, bytes);
  put(`${code}.json`, JSON.stringify(unit, null, 1)); // last, because the site shows the unit once this is there
  for (const name of readdirSync(dir)) if (mine.test(name) && !files.has(name)) rmSync(path.join(dir, name));
}
