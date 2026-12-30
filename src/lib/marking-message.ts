import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { haskellStarter } from "./haskell-starter";
import { readWork } from "./haskell-work";
import { folderPath, markingPath, paperId, paperTotals, scriptPath, STUDY_DIR, type Paper } from "./library";
import { blitzPath, canBlitz } from "./paper-blitz";
import { markingPrompt } from "./paper-marking";
import { NO_FILE } from "./platform";

const HASKELL_RULES = path.join(homedir(), ".claude/skills/haskell-marking/SKILL.md");

/** The marking prompt of a paper in the library, with its paths filled in. The paper's page copies it, and skills/mark-paper gets it from /api/marking. */
export function markingMessage(paper: Paper): string {
  const id = paperId(paper), starter = haskellStarter(STUDY_DIR, paper), work = starter && readWork(starter);
  const where = (role: string) => { const f = paper.files.find((x) => x.role === role && x.ok); return f && path.join(path.resolve(STUDY_DIR), f.path); };
  return markingPrompt({
    course: paper.course, title: paper.title, total: paperTotals()[id] ?? null, folder: folderPath(paper), saveTo: markingPath(paper), noFile: NO_FILE, saveBlitzTo: canBlitz(paper) ? blitzPath(STUDY_DIR, paper) : undefined, scriptPath: scriptPath(paper), questions: where("Questions") ?? "missing, ask me for it",
    skeleton: starter && !starter.missing.includes(starter.main) ? (starter.editable.length > 1 ? path.join(folderPath(paper), "Skeleton") : starter.files[0].path) : undefined,
    code: work?.changed ? (work.modules.length > 1 ? work.folder : work.file) : undefined,
    solutions: where("Solutions"), answers: where("My answers"), rules: /haskell/i.test(id) && existsSync(HASKELL_RULES) ? HASKELL_RULES : undefined,
  }) + "\n6. Experimental AI dashboard. After finalising the original mark, follow " + path.resolve("skills/learning.md") +
    " to preserve my working in Transcript.typ and record strengths, mistakes and follow-ups in Learning.json in the same paper folder. Respect any no-spoilers request throughout. Do not use my history to assign marks.\n";
}
