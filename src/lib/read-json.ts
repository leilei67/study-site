import { readFileSync, statSync } from "node:fs";

const read = new Map<string, { stamp: string; value: unknown }>();

/** What a JSON file holds, or null if there is no such file. It is read again only after it has changed, and everyone gets the same object: do not change it. */
export function readJson<T>(file: string): T | null {
  const found = statSync(file, { throwIfNoEntry: false });
  if (!found?.isFile()) return null;
  const stamp = `${found.mtimeMs} ${found.size}`, known = read.get(file);
  if (known?.stamp === stamp) return known.value as T;
  const value = JSON.parse(readFileSync(file, "utf8")) as T;
  read.set(file, { stamp, value });
  return value;
}
