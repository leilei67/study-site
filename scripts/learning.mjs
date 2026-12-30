import path from "node:path";
import { fileURLToPath } from "node:url";
import { readArchive, londonDay } from "../src/lib/learner/paper-store.ts";
import { profile, paperBrief } from "../src/lib/learner/papers.ts";

const root = process.env.STUDY_DIR || fileURLToPath(new URL("../library", import.meta.url));
const archive = readArchive(path.resolve(root));
const selected = process.argv[2] || "";
const data = profile(archive, londonDay(), selected);
if (selected && !data.papers.length) throw Error("No marked papers for " + selected);
for (const paper of data.papers) {
  if (paper.warning) {
    console.error(paper.course, paper.title, paper.warning);
    process.exitCode = 1;
  }
}
console.log(data.papers.length, "papers,", data.review.length, "parts");
console.log(paperBrief(data));
if (process.argv.includes("--queue")) for (const item of data.next) {
  console.log([item.course, item.title, item.part, item.topic, item.state, item.due, item.evidence].join(" · "));
}
