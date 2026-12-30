---
name: mark-paper
description: Mark a finished past paper, Haskell tests and blitzes included, and save the examiner's report where the study site shows it. Use when the student names a paper to mark or mark again, for example "mark Analysis 2024 Jan".
---

# Mark a past paper

The study site writes the brief for each paper: where its files are, how to mark it and where the report goes. It is the student's own prompt, the one behind **Copy marking prompt** on the paper's page.

1. **Fetch the brief.** Send only the paper's name (course, year, sitting), without other words such as "blitz".

   ```bash
   curl -sSG http://localhost:3100/api/marking --data-urlencode "paper=Analysis 2024 Jan"
   ```

   You have the brief when the reply starts with `Name this chat`. Otherwise:

   - **A list of papers.** If what the student said settles which one it is, fetch again with that line of the list. If not, ask them.
   - **No connection.** The site is closed. Ask the student to open it with `Start study site.command` in the study-site folder, then fetch again. Mark only from the brief.

2. **Follow the brief to the end,** as if the student had pasted it. Where it says "this message", it means what the student sent you: their answers may be attached there, and there they say if the paper was a blitz. You are done when the checks in the brief's last step pass.
