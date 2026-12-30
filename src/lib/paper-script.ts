import { execFile } from "node:child_process";
import { link, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { toolEnv } from "./platform.ts";

const convert = promisify(execFile);
const images: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };

/** Stage beside the paper, then publish the complete script only if there isn't one already. */
export async function saveScript(files: File[], destination: string, rotation: number) {
  if (!files.length || files.some(f => !f.size)) return "Choose a PDF or photos of your answers.";
  if (files.reduce((sum, f) => sum + f.size, 0) > 80_000_000) return "Keep the script under 80 MB.";
  const pdf = files.length === 1 && files[0].type === "application/pdf";
  if (pdf && await files[0].slice(0, 5).text() !== "%PDF-") return "Choose a valid PDF.";
  if (!pdf && files.some(f => !Object.hasOwn(images, f.type))) return "Choose one PDF or a set of JPEG, PNG, WebP or HEIC photos.";
  if (![0, 90, 180, 270].includes(rotation)) return "Choose a rotation from the list.";
  const folder = await mkdtemp(path.join(path.dirname(destination), ".script-"));
  const output = path.join(folder, "script.pdf");
  try {
    if (pdf) {
      await writeFile(output, new Uint8Array(await files[0].arrayBuffer()));
    } else {
      const inputs: string[] = [];
      for (const [index, file] of files.entries()) {
        const input = path.join(folder, String(index));
        await writeFile(input, new Uint8Array(await file.arrayBuffer()));
        inputs.push(images[file.type] + ":" + input + "[0]");
      }
      await convert("magick", [...inputs, "-auto-orient", "-rotate", String(rotation), "-strip",
        "-background", "white", "-alpha", "remove", "-units", "PixelsPerInch", "-density", "180",
        "-compress", "jpeg", "-quality", "95", output], { env: toolEnv(), timeout: 90000, windowsHide: true });
    }
    await link(output, destination);
    return null;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "EEXIST") return "A script is already saved. Refresh to see it.";
    if (!pdf && code === "ENOENT") return "ImageMagick is unavailable. Upload a PDF instead.";
    return "Could not save the script. Check that the files open and the paper folder is writable.";
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
