import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { foldersIn, paperFolder, type PaperName } from "../paper-files.ts";
import { readMarking } from "../paper-marking.ts";
import { readUpsolved } from "../paper-upsolved.ts";
import { paperBrief, profile, validateRecord, type Archive } from "./papers.ts";

export const londonDay = (date = new Date()) => date.toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
export const transcriptPath = (root: string, paper: PaperName) => path.join(paperFolder(root,paper), "Transcript.typ");

export function readArchive(root: string) {
  const base = path.join(root,"PPQs"), archive: Archive[] = [];
  for (const course of foldersIn(base)) for (const title of foldersIn(path.join(base,course))) {
    const paper = {course,title}, folder = paperFolder(root,paper);
    const file = (name: string) => path.join(folder,name);
    const has = (name: string) => existsSync(file(name));
    const report = file(has("Marking.typ") ? "Marking.typ" : "Marking.md");
    if (!existsSync(report)) continue;
    const {mark} = readMarking(readFileSync(report,"utf8"));
    if (!mark) continue;
    const item: Archive = {course,title, date:londonDay(statSync(report).birthtime), original:mark,
      upsolved:readUpsolved(root,paper), parts:[], transcript:has("Transcript.typ"), script:has(title + " - My answers.pdf"), reflection:has("Reflection.typ")};
    if (item.transcript) {
      const source = readFileSync(file("Transcript.typ"),"utf8");
      item.headings = [...source.matchAll(/^== ([\w .()_-]+) \[p\. \d+\]/gm)].map(m => m[1]);
    }
    if (has("Learning.json")) {
      try {
        const data = validateRecord(JSON.parse(readFileSync(file("Learning.json"),"utf8")),mark);
        item.date = data.date;
        item.parts = data.parts;
      } catch (e) {
        item.warning = e instanceof SyntaxError ? "Invalid learning record." : (e as Error).message;
      }
    }
    archive.push(item);
  }
  return archive.sort((a,b) => b.date.localeCompare(a.date) || b.title.localeCompare(a.title));
}

export const teachingBrief = (root: string, course = "") => paperBrief(profile(readArchive(root), londonDay(),course));
