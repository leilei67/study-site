# Study site

My own local version of `tutor-site`, for problem units and past papers. One person, no login, no
server: the pages, the database and every file stay in this folder. Only Claude's work, Get sheets and updates need the internet.

## Start

Double-click `Start study site.command` (Mac) or `Start study site.cmd` (Windows), or:

```bash
npm run dev
```

Then open <http://localhost:3100>. The site only answers this computer (`src/lib/local-only.ts`), because it has no login.
In Safari, File > Add to Dock gives it its own window; the server still has to be running.
Run one server at a time: two on the same `.data/` can damage the database.

## Updates

When there is a new version on GitHub, the dashboard says so. Press **Update** there or in Settings: the app closes, updates and opens again by itself. If it does not open at all, run `npm run update` in its folder.
This works for a downloaded zip and for a `git clone` on the branch `main`. `scripts/start.mjs`, which `npm run dev` runs, does it with `scripts/update.mjs`.

- **Your work stays.** `.data`, `library` and `.env` files are not part of a version, and an update never writes there, except for its own notes in `.data`. The database from before the last update is in `.data/before-update`.
- **If you changed the app's own files,** a zip keeps your change unless the new version changes the same file. Then your file moves to `.data/your-changes`, and Settings says so. In a clone, git stops and names the file.
- **If the new packages do not install,** the old version comes back.

The app asks GitHub for the list of changes when you open the dashboard, at most every 6 hours, or Settings. It sends nothing about you.

**To send out an update,** run the [checks](#checks), commit, and push to `main`. That is all: everyone's app offers it, with the first line of each commit as what is new, so write those for your friends.
Keep people's data in `.data` or `library`, and only ever add to `SCHEMA_SQL` in `src/lib/schema.ts`. `tests/update.test.mjs` stops a change that would drop, rename or empty something.

## Finding your place

- **`/arch`** finds any problem by the code on its handout, its name, source, unit or topic. Enter opens it when only one is left. Topics are searched but not shown, because they can give the method away.
- **`/profile`** shows which units each suit's points came from and what the next level needs. `/stats` leads there.
- **`/get`** adds problem sheets, with their handout, hints and solutions, and all the past papers from the sheets website (`../study-suite-sheets`). See [Get sheets](#get-sheets).
- **"Manage" on the dashboard** moves units and books up or down, drops units you are not working on and adds them back. A dropped unit keeps its work, points and pages. Uni and Non-uni are managed separately. The arrangement is in the table `unit_lists` (`src/lib/unit-list.ts`), so exporting units again does not undo it.
- **On a hint page,** Esc goes back to the problem. ← and → only move between hints you have already opened.

## Get sheets

Press **Add** on `/get`, or **Add to my app** on the website, and the sheet is on your dashboard. When someone publishes a new version, the button says **Update**. Updating keeps your work and points, which are stored by problem code, and a problem that is gone from the sheet keeps its page.
Sheets from Imperial need you to sign in on the website once; the link there signs the app in too (`.data/sheets-pass`).

**Add all to my app** on the website's page Past papers downloads every paper that you do not have into `library/PPQs`, with what it is out of and the files that a Haskell test starts from. It starts by itself when the app opens. **Get all past papers** on `/get` does the same, and **Add** beside a course gets only that course. A course that is new on the website shows up there by itself. A file that is there is never replaced. This needs the Imperial sign-in too.

A sheet's files go in `.data/units`, beside the units you made yourself. A unit you made is never replaced. The website's address is in `src/lib/sheets-site.ts`, and the app downloads from nowhere else, because it shows a sheet's hints as they come.

To share a unit you made: install it here with `build.py --install`, then run `node scripts/publish.mjs CODE` in `study-suite-sheets`. For new past papers it is `node scripts/papers.mjs`.

## Past papers

Each past paper has a folder with everything about it, `library/PPQs/<course>/<title>`:

| File | What it is |
| --- | --- |
| `<title> - Questions.pdf`, `<title> - Solutions.pdf` | The paper and its solutions |
| `<title> - My answers.pdf` | Your script |
| `Marking.typ` | Your mark and the examiner's report |
| `Reflection.typ` | Your reflection |
| `Upsolved.txt` | Your upsolved mark |
| `Blitz.typ` | Haskell papers only: your blitz mark, and the examiner's report on the blitz |
| `Skeleton`, `My work` | Haskell January tests: the files you were given, and your copy of them |

**Add your own papers** (`/papers/add`) is for papers from any other school or exam board. It needs no sign-in, and nothing leaves this computer. Choose the PDFs of one subject. The names that Edexcel, AQA, OCR and Cambridge give their files are turned into a paper's name and into questions or solutions (`src/lib/own-papers.ts`), and you can change both before adding them. Mark schemes count as solutions. Examiners' reports, answer booklets and second copies are left out unless you say otherwise.

You can also put a paper's PDFs in the course's folder yourself, with these names. The site moves them into the paper's folder when you open a page that lists papers. It moves files from the older layout (`Marking`, `Upsolved`, `Reflections`, `PPQs/Haskell/Skeletons` and `PPQs/Haskell/My work`) in the same way. It never replaces a file: if the paper already has one of that name, the loose one stays where it is and is not used. This is in `src/lib/paper-files.ts`.

`/papers` tracks marks: one box per paper, sorted by its name into January, Interim (or mid-term) and May (with resits).
The **View** button at the top right has a checkbox for each type and course. Untick one to hide it; the choice is kept in a cookie, and marks and ♠ stay. New types and courses start ticked.
Type `34`, `34/40` or `85%` and press Enter; clear the box to remove the mark. "Sols" opens the solutions, and the rest of the box opens the paper's page.
`library/paper-totals.json` says what each paper is out of (`"Analysis/2025 05 May Exam": 120`). For a paper that is not listed, type `34/40`.

For Haskell January tests, **Open work folder** opens the paper's `My work` folder in Finder or File Explorer. **Edit my code** edits the same main file on the paper page. Save with ⌘ S, Ctrl S or **Save code**. Returning to the page picks up changes from an external editor. The marking prompt uses your saved code once you have edited it. **Download clean ZIP** always uses the original questions PDF and `Skeleton`. Reopening the folder only fills in missing files and leaves your edits intact.

**Marking without copying:** in Claude Code or the ChatGPT app, with this folder as the project, say "mark Analysis 2024 Jan". The skill `skills/mark-paper` gets the paper's marking prompt from the site, so the site must be open.
It asks `/api/marking?paper=Analysis 2024 Jan`, which answers with the text of the copy button (`src/lib/marking-message.ts`). A name that fits several papers, or none, gets a list to choose from (`src/lib/paper-find.ts`).

**Marking:** on a paper's page, "Copy marking prompt" copies a message for an AI that can read and write files on this computer (Claude Code or the ChatGPT app,
with this folder in its project). It has the chat's name (“Analysis 2020 Jan”), the paths of the paper and its solutions, the paper's folder and where to save the result in it. Attach your answers, or save them
as `<title> - My answers.pdf` in that folder and their path is included. Haskell papers have no solutions, so their prompt points to the `haskell-marking` skill.

Use **Add my script** before copying the prompt to save one PDF or a set of photos locally. It is not shown once the paper has a script, a transcript or your edited Haskell code. Photos are sorted by filename and combined into a PDF with ImageMagick (`magick`). The optional rotation applies to every photo. **Open my script** opens the saved copy, and **View transcript** opens the AI's transcript of your working. If you attach answers in chat instead, the prompt asks the marker to save a copy when accessible.

The AI writes a Typst file, `Marking.typ` in the paper's folder, with a line like `Mark: 31/40`, a summary, a table of marks and examiner comments, quotations, corrections and practice suggestions. In a section heading, `[p. 2]` links to that page of the saved script. Typing a mark changes only the mark line, so recheck the breakdown if you edit it.
Marking a paper again replaces the file. Reports from before 24 December 2026 are `Marking.md` files with LaTeX: they still show, until a `Marking.typ` for the same paper takes over. The site shows the new mark when you come back to its window. The prompt's text is in `src/lib/paper-marking.ts`.

**My reflections** on each paper lets you write and edit personal notes before or after marking. Save with the button, ⌘ Enter or Ctrl Enter. They are written in Typst, like the reports, and stored as `Reflection.typ` in the paper's folder. Re-marking leaves this file alone.

**Upsolved mark:** the top box on a paper's page is for what you would get after going back to the questions you missed. It is typed like the mark and stored as `Upsolved.txt` in the paper's folder, so marking the paper again leaves it alone. On `/papers` it takes the place of the mark, with a purple percentage: typing there changes the upsolved mark, and clearing it brings the mark back. If the paper has no mark of its own yet, typing there saves that mark, and clearing the box removes the upsolved mark. The bar is green up to your mark and purple from there to the upsolved mark. An upsolved mark counts the paper as done, but is not in the averages.

**Blitz:** a Haskell paper done against the clock, aiming for 70% of the marks in under half the time (`BLITZ_GOAL` in `src/lib/paper-marks.ts`). Type the mark in the box "Blitz mark" on the paper's page. Papers of other courses do not have that box (`canBlitz` in `src/lib/paper-blitz.ts`). It is stored in `Blitz.typ`, so it never replaces your mark. The bar is blue, and full at 70%. Hover over the words "Blitz mark" to see the mark to aim for. On `/papers` a blitz shows until the paper has a mark of its own: typing there saves that mark, and clearing the box removes the blitz mark. If you upsolve after a blitz, the bar is blue up to the blitz mark and purple from there.
To have one marked, copy the marking prompt and add that it was a blitz: the report then goes in `Blitz.typ`. A blitz counts the paper as done, but is not in the averages. It earns half the ♠: see **Strength** below.

**Typst:** `src/lib/typst.ts` runs the `typst` program (0.15 or later, `brew install typst` on a Mac, `winget install --id Typst.Typst` on Windows) to turn both kinds of file into HTML, and keeps only text, tables and maths. A file that does not compile is shown as written, with the error above it. Handouts stay in LaTeX.

**Strength:** a paper with a mark above 0 is worth ♠, whatever the mark is: 10♠ for a January test, 20♠ for a Haskell test or any other paper (`paperWorth` in `src/lib/paper-marks.ts`).
It counts from the day the paper was first marked or upsolved. Setting the mark to 0 or clearing it takes the ♠ away again, unless the paper is upsolved.
A paper counts once: an upsolved mark earns the ♠ if the paper has no mark of its own, and adds nothing if it has.
A blitz mark earns half: 10♠. The other 10♠ come on the day you mark or upsolve that paper. A blitz after that adds nothing.

## Study time

The site guesses when you studied each day. You can check it on `/calendar` during the day, and the next day a calendar at the top of every page asks about anything you have not saved. Drag a block or its edges
to change the time, and drag on an empty part to add one. Click a block to select it: Delete removes it, and ⌘C and ⌘V copy it, even to another day. A pasted block goes where the mouse is, or after the block there, and is cut short at the next one.
So to leave out a break, shorten the block, copy it and paste it after the break. ⌘Z takes back the last change. Ctrl works as well as ⌘. Each saved hour is 1♥, and ♥ are only added when you save.

Click a block's title to change it. As you type, the site predicts what it was, like autocomplete for code: Tab takes the prediction, ↑ and ↓ pick another, Enter keeps your own words and Esc leaves the title alone.
A title can be a unit, a problem sheet, a past paper or anything else, such as "Maths society talk". A block with a unit's code on it counts towards that unit; the rest are "Other study" on `/profile/points`.
Predictions put what you did nearest in time first, then titles you used lately (`src/lib/study-suggest.ts`, with the list from `src/lib/study-titles.ts`).

`/calendar` shows your study by month, week or day. Dashed blocks and "h?" are guesses you have not saved. Open today or any earlier day to change it, or to fill it in if the site noticed nothing; this works with tracking off too.
Today goes up to the current quarter of an hour. You can save it as often as you like: what you do afterwards is added as a new guess, and a guess you removed does not come back.
`/study-demo` is the calendar with a made-up day, and saves nothing.

**Time Tracking** on `/profile` has the time on each subject: units, sheets and past papers, from the days you saved on the calendar plus any hours typed on "Record work". Guesses are left out, and no other page shows time for now.
Beside it are the past papers done in the last 1, 2, 4, 8 or 12 weeks, by day up to 4 weeks and by week after that. Each paper is counted once, on the day it was first marked, upsolved or blitzed, with a line per subject. A subject is a course folder in `library/PPQs`. Its colour is set in `src/lib/subjects.ts` and `globals.css`.

Switch it off on `/settings`: the site then notices and asks nothing. Hours you saved stay.

- **What it notices:** moving the mouse, scrolling, clicking or typing on a unit, handout, question, past paper or saved AI chat; opening a paper, sheet or other file, or a Haskell test's ZIP; and leaving any of these pages, by closing it or going to another tab. It cannot see work in other apps.
  Files open on `/files/read`, which is the browser's own PDF viewer on a page of the site, because a PDF by itself cannot tell the site when you close it.
- **The guess** (`src/lib/study-time.ts`): a gap of up to 45 minutes counts, because you may be working on paper; a longer one is a break. A single glance does not count, and neither does flicking through pages.
  After you open the questions of a sheet or past paper, or a unit's handout, coming back to the same one within 3 hours counts as having worked on it all that time. Closing a paper's PDF counts as coming back to it.
  This stops once you open a past paper's solutions, and while you are away from a handout that you closed or left for another tab: then only the 45 minutes count. A handout that is still on the screen when the Mac goes to sleep was not left. Blocks start and end on quarters of an hour. Days run from 4 am to 4 am.
- **Which unit gets the hours:** they are shared by the time spent on each. A problem sheet opened from `/files` counts for its unit, if it has one. Time on past papers and other files is "Other study" on `/profile/points`.
- **Cost:** the page sends the path it is on: once when you open it, then at most once in 5 minutes and only after you do something, and once when you leave it. A day is one row in the table `study_days`; the switch is in `study_tracking`.
- **Where it is kept:** only on this computer, in `.data/pglite`, which git ignores. A row has what the site noticed, the blocks you saved, how much it had noticed by then and the hours by unit.

"Record work" still has a box for extra hours. It starts at 0 while tracking is on, so that time is not counted twice.

## Profile

The foot of the dashboard shows the ♠ (uni) and ♣ (non-uni) earned on each of the last 14 days, beside your active days this month and last month. They add up to the same totals as on `/profile/points`.

`/profile` is laid out like a Codeforces profile, with OTIS's levels and suits: active days, problems solved at each difficulty (D1 to D6), problems solved in each
**book**, and problems you tried but have not solved. Below them are your latest results, the ranks you have reached and your past paper marks.
**Problems**, in the bar at the top, is your favourite problems (`/profile/problems`). Add one with ☆ Favourite on its page.
**Points**, beside it, is where the points of each suit came from and what its next level needs (`/profile/points`). The four level bars link there.
Your title and its colour are `MY_RANK` in `src/lib/levels.ts`; your level's own rank is still in the Ranks table.
The graph of all the ♣ and ♠ you have earned over time is off the page for now. Its code is still there: `PointsGraph` in `src/app/profile/charts.tsx`.
A bar or a slice opens its problems in `/arch` (`/arch?q=D3`, `/arch?q=Analysis`). All of it is worked out from recorded work, marked problems and past paper marks (`src/lib/profile-stats.ts`), so deleting work changes the past too.
A book appears once it has a unit. Your picture is shrunk to 800 px and kept in `.data/uploads/picture`. The name and bio are the ones on `/learner`, which Claude reads.

## Files

`library/` holds copies of the notes, past papers and problem sheets: `<Notes | Problem sheets>/<course>/<file>`, and a folder for each paper in `PPQs/<course>`. `/files` shows the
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

The wiki module `/wiki/P/usaco` follows the Bronze chapters of the [USACO Guide](https://usaco.guide/bronze). A finished chapter is a unit with a handout,
hints and solutions. It keeps the guide's problems, order, difficulty and tags, and the guide's starred problems are required.
Basic Complete Search (`BCS`) is made. `content/usaco.json` lists every chapter of the guide, and `npm test` checks the finished ones against it.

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

A unit made on this Mac goes on the page whose title is its course, without being listed there: `linear-algebra.md` has L07 this way. A module without units is not shown. The subject **Misc** (`wiki/X`) is for sheets that belong to no course.
Any other unit that no page lists appears on `/wiki` under "Not in a module yet". Nothing needs unlocking here, unlike in `tutor-site`.

## Mac and Windows

The site runs on both. Everything that differs (opening folders, finding programs, zip files, Anki's folder) is in `src/lib/platform.ts`, except how `scripts/start.mjs` closes the app to update it.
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

`.data/pglite` is the database and `.data/uploads` holds the PDFs and photos. Past-paper marks, feedback and
reflections are in each paper's folder in `library/PPQs`. None of these is in git. To back up, stop the site and copy `.data` and `library`.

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

Pick Classic, Dark, Plum light or Plum dark on `/settings`; a cookie remembers it. Their colours are in
`src/app/themes.css`. To add one, add a block there, a swatch, and a name in `src/components/theme.tsx`.

## Unfinished parts

`/coding`, `/chats`, `/learner` and the Anki deck of every unit are not finished, so the sidebar leaves them out until you turn on **View unfinished parts** on `/settings`.
Their addresses work either way. The list is `UNFINISHED` in `src/components/sidebar.tsx`.

## Simple view

**Simple**, under View on `/settings`, swaps the frame, sidebar, levels and pictures for one plain column with a short menu. It lists Uni and Non-uni
units together and starts with the problem to do next. The other pages are under "More", with the way back to the full view; unfinished parts are left out there too. It works with every theme.
Favourites, adding to Anki, points and managing units are only in the full view. A cookie remembers the choice. See `src/components/view.tsx` and `src/app/simple.css`.

## Adaptive handouts

Choose Uni or Non-uni on the dashboard. Rank combines both modes. Legacy units retain clubs.

### Create a university handout

Use [the shared university handout skill](skills/uni-handouts/SKILL.md) with
[standing preferences](skills/uni-handouts/FEEDBACK.md) and the [local ARCH build guide](skills/uni-handouts/ARCH.md).

On **New handout** (`/new-handout`, in the sidebar), choose a sheet and press "Copy handout prompt" (or use the same button beside the sheet on `/files`). Paste it into a new
chat in Claude Code or the ChatGPT app. It has the chat's name ("Analysis PS8 handout"), the paths of the sheet, its solutions and the lecture notes, and points to the skill. For a sheet that is
not in `library/` yet, keep "Another sheet" and attach the PDF; the prompt has it saved there. The list leaves out sheets that already have a unit. The prompt's text is in `src/lib/handout-prompt.ts`.

To build the PDF you need TeX Live and uv: `brew install texlive uv`. The builder, the LaTeX template and Evan Chen's `evan.sty` are in `skills/uni-handouts/`:

```bash
python3 skills/uni-handouts/build.py .data/handouts/<course>/<version> --install
```

Your sheets are in `.data/handouts/` and your units in `.data/units/`. Git ignores both, so updating the app never touches them. After an update, make them again with the new template:

```bash
python3 skills/uni-handouts/build.py --update
```

`--publish` puts a unit in `content/` instead, for the app's next version. `src/lib/own-units.ts` joins the two sets; a unit of your own comes before one of the app's with the same code.

The skill makes the AI do this:

1. **Keep the entire original sheet.** Preserve every question, optional exercise and subpart in order, with its wording, diagrams and numbering. A time budget can set a stopping point without cutting questions.
2. **Fill only gaps.** Match the problems to the skills in the notes. Append a labelled supplementary section only where students lack practice. For example, if the sheet uses a theorem but never asks students to check its hypotheses, add a question that tests those hypotheses. If coverage is complete, add nothing.
3. **Build the PDF.** Use Evan Chen’s actual `evan.sty` with LuaLaTeX, the OTIS layout and 1–3 guided walkthroughs. Give practice problems spade weights and green ARCH links. At the end of the PDF and in the ARCH worked solution, give every walkthrough point a matching labelled answer with reasoning, including all subparts. Keep practice proofs in ARCH and a separate marking guide.
4. **Connect ARCH.** Use the same source for the PDF and local unit. Each green code opens `http://localhost:3100/arch/<CODE>`. Start with a small hint, reveal one idea at a time and offer the answer separately. Keep original codes stable and assign fresh ones to additions.
5. **Check the result.** Match every original question and subpart across the sheet, PDF, local unit and key. Check each new question against its coverage gap, then verify links, formulas and spade totals. Open the result at `/unit/<UNIT>` and `/pdf/<UNIT>`.

For the next handout, the AI reads your results from `/api/practice?mode=uni&course=Analysis`. Back up `.data/handouts` and `.data/units` with the database.

The site had its own problem sheets (add a PDF, Claude reads it) until 23 December 2026. That code is at `c6fb227` in the local backup of the old commits; its empty database tables were left alone.
