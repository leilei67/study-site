import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";

// Uploaded photos and PDFs, as plain files in .data/uploads.
const LOCAL = path.join(process.cwd(), ".data", "uploads");
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
export const MAX_IMAGE_BYTES = 3_000_000;
export const MAX_PDF_BYTES = 40_000_000;

/** The file's name by its content, so that the same file can be recognised later. */
export async function contentName(file: File): Promise<string> {
  const hash = createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex").slice(0, 32);
  return `${hash}.${TYPES[file.type]}`;
}

async function save(prefix: string, file: File, max: number, own?: string): Promise<string> {
  if (file.size > max) throw new Error(`${file.name} is too large (at most ${max / 1_000_000} MB).`);
  const name = `${prefix}/${own ?? `${randomUUID()}.${TYPES[file.type]}`}`;
  await mkdir(path.dirname(path.join(LOCAL, name)), { recursive: true });
  await writeFile(path.join(LOCAL, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

export async function saveImage(prefix: string, file: File, own?: string): Promise<string> {
  if (!TYPES[file.type] || file.type === "application/pdf") throw new Error(`Unsupported image type ${file.type}`);
  return save(prefix, file, MAX_IMAGE_BYTES, own);
}

export async function savePdf(prefix: string, file: File, own?: string): Promise<string> {
  const head = Buffer.from(await file.slice(0, 5).arrayBuffer()).toString("latin1");
  if (file.type !== "application/pdf" || head !== "%PDF-") throw new Error(`${file.name} is not a PDF.`);
  return save(prefix, file, MAX_PDF_BYTES, own);
}

/** Absolute path of a stored file, or null for a name this module did not make. */
export function storedPath(name: string): string | null {
  return /^[a-z0-9/_-]+\.(jpg|png|webp|pdf)$/i.test(name) ? path.join(LOCAL, name) : null;
}

export async function readStored(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  const file = storedPath(name);
  if (!file) return null;
  const type = Object.keys(TYPES).find((t) => name.endsWith("." + TYPES[t]))!;
  try {
    return { bytes: await readFile(file), type };
  } catch {
    return null;
  }
}

export async function removeStored(names: string[]) {
  for (const name of names) {
    const file = storedPath(name);
    if (file) await rm(file, { force: true });
  }
}
