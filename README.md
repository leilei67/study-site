# Study site

My own local version of `tutor-site`, for problem units and past papers. One person, no login, no
server: the pages, the database and every file stay in this folder. Only Claude's work needs the internet.

## Start

Double-click `Start study site.command` (Mac) or `Start study site.cmd` (Windows), or:

```bash
npm run dev
```

Then open <http://localhost:3100>. The site only answers this computer (`src/lib/local-only.ts`), because it has no login.
In Safari, File > Add to Dock gives it its own window; the server still has to be running.
Run one server at a time: two on the same `.data/` can damage the database.

## Finding your place

- **`/arch`** finds any problem by the code on its handout, its name, source, unit or topic. Enter opens it when only one is left. Topics are searched but not shown, because they can give the method away.
- **`/profile`** shows which units each suit's points came from and what the next level needs. `/stats` leads there.
- **"Manage" on the dashboard** moves units and books up or down, drops units you are not working on and adds them back. A dropped unit keeps its work, points and pages. Uni and Non-uni are managed separately. The arrangement is in the table `unit_lists` (`src/lib/unit-list.ts`), so exporting units again does not undo it.
- **On a hint page,** Esc goes back to the problem. ← and → only move between hints you have already opened.

## Past papers

`/papers` tracks marks: one box per paper in `library/PPQs`, sorted by its name into January, Interim (or mid-term) and May (with resits).
Type `34`, `34/40` or `85%` and press Enter; clear the box to remove the mark. "Sols" opens the solutions, and the rest of the box opens the paper's page.
`library/paper-totals.json` says what each paper is out of (`"Analysis/2025 05 May Exam": 120`). For a paper that is not listed, type `34/40`.

**Marking:** on a paper's page, "Copy marking prompt" copies a message for an AI that can read and write files on this computer (Claude Code or the ChatGPT app,
with this folder in its project). It has the chat's name (“Analysis 2020 Jan”), the paths of the paper and its solutions, and where to save the result. Attach your answers, or save them
as `<title> - My answers.pdf` beside the paper and their path is included. Haskell papers have no solutions, so their prompt points to the `haskell-marking` skill.

Use **Add my script** before copying the prompt to save one PDF or a set of photos locally. Photos are sorted by filename and combined into a PDF with ImageMagick (`magick`). The optional rotation applies to every photo. **Open my script** opens the saved copy. If you attach answers in chat instead, the prompt asks the marker to save a copy when accessible.

The AI writes a Typst file, `library/Marking/<course>/<title>.typ`, with a line like `Mark: 31/40`, a summary, a table of marks and examiner comments, quotations, corrections and practice suggestions. In a section heading, `[p. 2]` links to that page of the saved script. Typing a mark changes only the mark line, so recheck the breakdown if you edit it.
Marking a paper again replaces the file. Reports from before 24 December 2026 are `.md` files with LaTeX: they still show, until a `.typ` report for the same paper takes over. The site shows the new mark when you come back to its window. The prompt's text is in `src/lib/paper-marking.ts`.

**My reflections** on each paper lets you write and edit personal notes before or after marking. Save with the button, ⌘ Enter or Ctrl Enter. They are written in Typst, like the reports, and stored in `library/Reflections/<course>/<title>.typ` on this computer. Re-marking leaves this file alone.

**Typst:** `src/lib/typst.ts` runs the `typst` program (0.15 or later, `brew install typst` on a Mac, `winget install --id Typst.Typst` on Windows) to turn both kinds of file into HTML, and keeps only text, tables and maths. A file that does not compile is shown as written, with the error above it. Handouts stay in LaTeX.

**Strength:** a paper with a mark above 0 is worth ♠, whatever the mark is: 10♠ for a January test, 20♠ for a Haskell test or any other paper (`paperWorth` in `src/lib/paper-marks.ts`).
It counts from the day the paper was first marked. Setting the mark to 0 or clearing it takes the ♠ away again.

## Profile

The foot of the dashboard shows the ♠ (uni) and ♣ (non-uni) earned on each of the last 14 days, beside your active days this month and last month. They add up to the same totals as the graph on `/profile`.

`/profile` is laid out like a Codeforces profile, with OTIS's levels and suits: all the ♣ and ♠ you have earned over time, active days, problems solved at each difficulty (D1 to D6), problems solved in each
**book**, and problems you tried but have not solved. Below them are your latest results, the ranks you have reached and your past paper marks.
**Problems**, in the bar at the top, is your favourite problems (`/profile/problems`). Add one with ☆ Favourite on its page.
Your title and its colour are `MY_RANK` in `src/lib/levels.ts`; your level's own rank is still in the Ranks table.
The graph changes colour at 25, 100, 225, 400 … points, which take one suit to level 5, 10, 15, 20 ….
A bar or a slice opens its problems in `/arch` (`/arch?q=D3`, `/arch?q=Analysis`). All of it is worked out from recorded work, marked problems and past paper marks (`src/lib/profile-stats.ts`), so deleting work changes the past too.
A book appears once it has a unit. Your picture is shrunk to 800 px and kept in `.data/uploads/picture`. The name and bio are the ones on `/learner`, which Claude reads.

## Files

`library/` holds copies of the notes, past papers and problem sheets: `<Notes | PPQs | Problem sheets>/<course>/<file>`. `/files` shows the
notes and problem sheets and opens the files. A sheet with a unit links to it; any other has "Copy handout prompt". To add a file, put it in its course's folder.
`Sheet 8 - Questions.pdf`, `Sheet 8 - Solutions.pdf` and `Sheet 8 - My answers.pdf` are shown as one sheet. `library/sources.json`
records where each copy came from. The folder is not in git.

## ChatGPT and Claude outside this site

- **Context without searching:** the site writes everything an AI needs into `library/AI/`: one file per unit (questions, hints,
  solutions, progress, matching note results and Anki cards), `what-i-know.md`, `how-to-teach-me.md` and each course's searchable
  `lecture-notes.md`. `library/AGENTS.md` and `CLAUDE.md` tell Claude Code and the ChatGPT app to use them, so open `library/` as the
  project there. It is rewritten when something changes and costs no Claude call.
- **In a project on this computer:** "Copy project prompt" on a unit or a question, and "Copy prompt" beside a problem sheet on `/files`, copies a short message: the chat's name
  ("Analysis PS6"), and the paths of the sheet, its handout, the ARCH hints and solutions, the official solutions and `how-to-teach-me.md`. A unit belongs to a sheet when its course is the same and its
  chapter title starts with the sheet's name, like "Sheet 7 · Uniform continuity". ARCH hints and solutions are in the unit's file in `library/AI/<course>/`; its walkthroughs are in `content/units/<CODE>.json`.
- **In the browser:** "Ask ChatGPT" and "Ask Claude" on a question copy its context (on a unit, all of it); paste it as the first message.
- **Finding chats again:** `/chats` groups chats by unit, sheet or paper. Claude Code and ChatGPT app chats on this computer are read from
  `~/.claude/projects` and `~/.codex/sessions`. For chatgpt.com and claude.ai, save the link or import the data export. A chat is filed by
  itself if it names the sheet's file, contains a unit's question or began with the copied context; otherwise file it by hand.

## Chats and marking

Every question of a unit has **one chat**: send your solution (text, photos or a PDF) to get it marked, or ask for a nudge.
Claude's part runs the `claude` command on this computer with your own sign-in (`src/lib/claude.ts`). Your message, its files and the question are sent to Anthropic.

- **Not sending things twice:** `/chats` lists every chat and finds a pasted question even when it is worded a little differently. The site refuses a file
  already sent to that chat.
- **Solutions and hints:** Claude gets both from the unit.
- **Lecture notes and Anki:** the notes are the `lecture-flashcards` card files in `../../JMC-Anki/<course>/`; the course name picks the folder ("Linear algebra" → `linear-algebra`). The closest results go with each message, with how their Anki card is doing;
  Claude can search the rest of the course. It cites results as links to the PDF page and the card. This needs Anki open with
  AnkiConnect; without it only the card links and card states are missing.
- **Links to results:** "Def 18.5" or "Thm 20.2" in a unit of a course with lecture notes becomes a link by itself, if the notes have a result of that kind and number. Hovering shows the statement;
  clicking opens the card in Anki's notes view (graph, related results, PDF page) through the `lecture_notes` add-on, or in Anki's card browser if the add-on is older than this feature.
- **Cost:** one call per message. It holds the rules, the question, at most 2000 characters of memory, 3500 of notes and the last six
  messages. Old photos are never sent again, only what Claude read in them.

## Memory

`/learner` shows what Claude has learned: topics (from results, no AI needed), open gaps, and which ways of explaining worked.
You can correct all of it. Export a **teaching playbook** (ways of explaining and their counts, nothing personal) to start another
learner, or your **full profile** as a private backup. How it works and how to move it to `tutor-site`: `src/lib/learner/README.md`.

## Problem units

Units come from the `problem-units` skill. To add or update a course's units, run this from `OTIS-Suite`:

```bash
uv run ~/.claude/skills/problem-units/scripts/export_site.py ~/Desktop/JMC-Anki/analysis study-site --handout-base http://localhost:3100
```

`--handout-base` also rebuilds the course's own PDFs with links to this site; leave it out to copy the PDFs as they are.
The exporter takes every unit in the course folder.

**Pictures:** the dashboard, `/books` and the wiki show a picture for each unit. Each is a poster in the spirit of the OTIS unit artwork, drawn by
`uv run scripts/unit-posters.py` as `public/figs/unit-<CODE>.svg`: a scene that plays on the topic, the unit's name in big lettering and a few formulas. A unit without that file shows its first walkthrough's or first problem's diagram. `npm test` names units with no picture.

**Handout covers:** the unit's page shows the handout's first page, with the picture drawn in it if the page is mostly empty; click it to open the PDF. `uv run scripts/make-covers.py` makes
`public/covers/<CODE>.png` from `content/pdfs/`. The exporter runs it; run it yourself after changing a PDF or picture by hand. `npm test` names handouts with no cover.

## USACO Bronze

`/usaco` follows the Bronze chapters of the [USACO Guide](https://usaco.guide/bronze). A finished chapter is a unit with a handout,
hints and solutions. It keeps the guide's problems, order, difficulty and tags, and the guide's starred problems are required.
Basic Complete Search (`BCS`) is made; the page lists the other chapters as not made yet.

The sources are in `../coding/usaco`; its README says how to add a chapter. To rebuild one and put it on this site:

```bash
cd ../coding/usaco && uv run build.py basic_complete_search --install
```

Then run `uv run scripts/make-covers.py` here. The solutions PDF stays in `../coding/usaco/build`.

## Module wiki

`/wiki` describes each **module** (a course or problem set) and shows how far you are in its **submodules** (units). Pages are
`wiki/<subject>/<module>.md`, with the unit codes in `extra.units`. After adding a unit or editing a page, rebuild `content/wiki.json`:

```bash
uv run scripts/build-wiki.py
```

A unit that no page lists appears on `/wiki` under "Not in a module yet". Nothing needs unlocking here, unlike in `tutor-site`.

## Mac and Windows

The site runs on both. Everything that differs (opening folders, finding programs, zip files, Anki's folder) is in `src/lib/platform.ts`.
On Windows a lecture-note link opens Anki's card browser, not the add-on's notes view, and `scripts/unit-posters.py` still needs a Mac for its fonts.

## Settings (optional, in `.env.local`)

| Name | Meaning |
| --- | --- |
| `STUDY_DIR` | Folder with notes, papers and sheets. Default `library`. |
| `STUDY_MODEL` | Model for Claude's work on this site. Default `opus`. |
| `NOTES_DIR` | Folder with the lecture-note courses. Default `../../JMC-Anki`. |
| `TUTOR_MODEL` | Model for chats and marking. Default: `STUDY_MODEL`. |
| `NOTES_PDF_DIR` | Folder with the lecture-notes PDFs. Default: Anki's media folder. |

## Data and backups

`.data/pglite` is the database and `.data/uploads` holds the PDFs and photos. Past-paper marks and feedback are in
`library/Marking`. None of these is in git. To back up, stop the site and copy `.data` and `library`.

## Relation to tutor-site

Copied from `tutor-site` commit `a8f8943`, then cut down: no accounts, teaching, homework, unlocking units, Vercel, Neon or Blob.
This is a **separate git repository** with its own remote, `leilei67/study-site`. Never add tutor-site's GitHub repository here: Vercel deploys
from it. To move a feature between the two, copy the files by hand; this shows what differs:

```bash
git diff --no-index ../tutor-site/src src
```

The commits before 24 December 2026 are not on GitHub. They are kept on this Mac under `refs/backup/` and in
`../backups/study-site-history-2026-12-24.bundle`. Never push `refs/backup/`. The first of them (`430f900`) is the untouched copy, so
`git diff 430f900 -- src` shows what this version changed.
`getUser()` returns a fixed owner with id 1, so code that uses `user.id` works in both. Code that checks `user.role` does not.

## Checks

```bash
npm test && npx tsc --noEmit && npm run lint
```

## Themes

Switch between light and dark at the top of any page, or pick Classic, Dark, Plum light or Plum dark on `/settings`; a cookie remembers it. Their colours are in
`src/app/themes.css`. To add one, add a block there, a swatch, and a name in `src/components/theme.tsx`.

## Simple view

"Simple view" at the top of any page swaps the frame, sidebar, levels and pictures for one plain column with a short menu. It lists Uni and Non-uni
units together and starts with the problem to do next. The other pages are under "More", with the way back to the full view. It works with every theme.
Favourites, adding to Anki, points and managing units are only in the full view. A cookie remembers the choice. See `src/components/view.tsx` and `src/app/simple.css`.

## Adaptive handouts

Choose Uni or Non-uni on the dashboard. Rank combines both modes. Legacy units retain clubs.

### Create a university handout

Use [the shared university handout skill](skills/uni-handouts/SKILL.md) with
[standing preferences](skills/uni-handouts/FEEDBACK.md) and the [local ARCH build guide](skills/uni-handouts/ARCH.md).

On **New handout** (`/new-handout`, in the sidebar), choose a sheet and press "Copy handout prompt" (or use the same button beside the sheet on `/files`). Paste it into a new
chat in Claude Code or the ChatGPT app. It has the chat's name ("Analysis PS8 handout"), the paths of the sheet, its solutions and the lecture notes, and points to the skill. For a sheet that is
not in `library/` yet, keep "Another sheet" and attach the PDF; the prompt has it saved there. The list leaves out sheets that already have a unit. The prompt's text is in `src/lib/handout-prompt.ts`.

The skill makes the AI do this:

1. **Keep the entire original sheet.** Preserve every question, optional exercise and subpart in order, with its wording, diagrams and numbering. A time budget can set a stopping point without cutting questions.
2. **Fill only gaps.** Match the problems to the skills in the notes. Append a labelled supplementary section only where students lack practice. For example, if the sheet uses a theorem but never asks students to check its hypotheses, add a question that tests those hypotheses. If coverage is complete, add nothing.
3. **Build the PDF.** Use Evan Chen’s actual `evan.sty` with LuaLaTeX, the OTIS layout and 1–3 guided walkthroughs. Give practice problems spade weights and green ARCH links. At the end of the PDF and in the ARCH worked solution, give every walkthrough point a matching labelled answer with reasoning, including all subparts. Keep practice proofs in ARCH and a separate marking guide.
4. **Connect ARCH.** Use the same source for the PDF and local unit. Each green code opens `http://localhost:3100/arch/<CODE>`. Start with a small hint, reveal one idea at a time and offer the answer separately. Keep original codes stable and assign fresh ones to additions.
5. **Check the result.** Match every original question and subpart across the sheet, PDF, local unit and key. Check each new question against its coverage gap, then verify links, formulas and spade totals. Open the result at `/unit/<UNIT>` and `/pdf/<UNIT>`.

For the next handout, the AI reads your results from `/api/practice?mode=uni&course=Analysis`. Back up `.data/handouts` with the database.

The site had its own problem sheets (add a PDF, Claude reads it) until 23 December 2026. That code is at `c6fb227` in the local backup of the old commits; its empty database tables were left alone.
