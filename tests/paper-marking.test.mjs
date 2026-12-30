import assert from "node:assert/strict";
import test from "node:test";
import { feedbackHtml, markingPrompt, readMarking, withMark } from "../src/lib/paper-marking.ts";

test("the prompt starts with the chat name and has every path", () => {
  const job = { course: "Analysis", title: "2020 01 January Test", total: 40, folder: "/s", saveTo: "/s/r.typ", saveBlitzTo: "/s/b.typ", scriptPath: "/s/script.pdf", questions: "/s/q.pdf", solutions: "/s/a.pdf" };
  const text = markingPrompt(job);
  assert.ok(text.startsWith('Name this chat "Analysis 2020 Jan".'));
  for (const part of ["Folder with everything about this paper: /s\n", "Paper: /s/q.pdf", "Mark scheme: /s/a.pdf", "Save the result in: /s/r.typ", "this was a blitz (70% of the marks in under half the time)", "use /s/b.typ as the result file", "Mark: <my marks>/40"]) assert.ok(text.includes(part), part);
  assert.ok(!markingPrompt({ ...job, saveBlitzTo: undefined }).includes("this was a blitz")); // only Haskell papers can be blitzed
  const bare = markingPrompt({ ...job, total: null, solutions: undefined });
  assert.ok(bare.includes("Mark scheme: none") && bare.includes("Mark: <my marks>/<total>") && !/undefined|null/.test(bare.replaceAll("/dev/null", "")));
});

test("maths prompts request a checked original transcript for both attached and saved scripts", () => {
  const job = { course: "Calculus", title: "2024 01 January Test", total: 30, folder: "/my paper", saveTo: "/my paper/Marking.typ", scriptPath: "/my paper/script.pdf", questions: "/my paper/q.pdf", learningGuide: "/site/skills/learning.md" };
  for (const paper of [job, { ...job, course: "Analysis", answers: job.scriptPath }]) {
    const prompt = markingPrompt(paper);
    for (const part of ["original working at: /my paper/Transcript.typ", "== 1(b)(ii) [p. 3]", "mistakes, crossed-out work and incomplete attempts", "corrections and upsolves separate", "every submitted page", 'html "/my paper/Transcript.typ" /dev/null', "/site/skills/learning.md", "Learning.json"]) assert.ok(prompt.includes(part), part);
  }
  assert.ok(!markingPrompt(job).includes("Add my script")); // the paper page hides it once there is a transcript
  const windows = markingPrompt({ ...job, saveTo: "C:\\papers\\Marking.typ", noFile: "NUL" });
  assert.ok(windows.includes('html "C:\\papers\\Transcript.typ" NUL'));
});

test("Haskell prompts keep source files and omit the maths transcript even without a starter", () => {
  const job = { course: "Haskell", title: "2025 Haskell January Test", total: 30, folder: "/s", saveTo: "/s/Marking.typ", saveBlitzTo: "/s/Blitz.typ", scriptPath: "/s/script.pdf", questions: "/s/q.pdf" };
  for (const paper of [job, { ...job, code: "/s/My work/SOL.hs", skeleton: "/s/Skeleton/SOL.hs" }]) {
    const prompt = markingPrompt(paper);
    assert.doesNotMatch(prompt, /transcript/i);
    assert.match(prompt, /Skip this step for a blitz/);
    assert.match(prompt, /Learning.json/);
  }
});

test("the mark is read however the AI writes its line, and an impossible one is ignored", () => {
  for (const line of ["Mark: 31.5/40", "**Mark:** 31.5 / 40 (79%)", "# Mark: 31.5/40", "\n- **Mark**: 31.5/40", "*Mark:* 31.5/40", "= Mark: 31.5/40"]) {
    assert.deepEqual(readMarking(`${line}\n\n- Good.\n`), { mark: { score: 31.5, total: 40 }, feedback: "- Good." }, line);
  }
  assert.deepEqual(readMarking("Mark: 41/40\n\n- Good."), { mark: null, feedback: "- Good." });
  assert.deepEqual(readMarking("- Marks lost on 3/4 questions."), { mark: null, feedback: "- Marks lost on 3/4 questions." });
  assert.deepEqual(readMarking(""), { mark: null, feedback: "" });
});

test("typing a mark keeps the feedback, and clearing everything leaves no file", () => {
  assert.equal(withMark("", { score: 20, total: 40 }), "Mark: 20/40\n");
  assert.equal(withMark("Mark: 31/40\n\n- Good.\n", { score: 20, total: 40 }), "Mark: 20/40\n\n- Good.\n");
  assert.equal(withMark("Mark: 31/40\n\n- Good.\n", null), "- Good.\n");
  assert.equal(withMark("Mark: 31/40\n", null), "");
});

test("feedback is escaped, and Haskell's $ is not taken for maths", () => {
  assert.equal(feedbackHtml("## Next\n- **Q1:** say $a<b$\n  first\n- `f $ x` beats `g $ y`\nBye <script>"),
    "<h3>Next</h3><ul><li><b>Q1:</b> say \\(a&lt;b\\) first</li><li><code>f $ x</code> beats <code>g $ y</code></li></ul><p>Bye &lt;script&gt;</p>");
});

test("reports show examiner comments, script page links, maths, quotes and the original totals", () => {
  const report = [
    "Mark: 5/6", "", "## Mark breakdown", "| Part | Mark | Comment |", "| --- | :---: | --- |",
    "| Q1 | 5/6 | Check $|x|$ and `x | y` |", "### Q1 [p. 2]", "> $x<0$ <img>", "$$", "x=1", "$$",
  ].join("\n");
  const html = feedbackHtml(readMarking(report).feedback, "/files/open/PPQs/a.pdf");
  assert.ok(html.includes('<th scope="row">Q1</th><td>5/6</td><td>Check \\(|x|\\) and <code>x | y</code></td>'));
  assert.ok(html.includes('href="/files/open/PPQs/a.pdf#page=2"'));
  assert.ok(html.includes("<blockquote>\\(x&lt;0\\) &lt;img&gt;</blockquote>"));
  assert.ok(html.includes("\\[ x=1 \\]"));
  assert.ok(!feedbackHtml(report).includes("href="));
  assert.equal(withMark(report, { score: 6, total: 6 }).trim(), report.replace("Mark: 5/6", "Mark: 6/6"));
});

test("new reports ask for a saved script and all deductions, existing scripts are reused", () => {
  const job = { course: "Analysis", title: "2021 01 January Test", total: 40, folder: "/s", saveTo: "/s/r.typ", saveBlitzTo: "/s/b.typ", questions: "/s/q.pdf", scriptPath: "/s/script.pdf" };
  const prompt = markingPrompt(job);
  for (const part of ["Save a copy of my script at: /s/script.pdf", "Examiner's comment", "= Where you lost marks", "= What to practise next", "[p. 1]", '--format html "/s/r.typ"']) assert.ok(prompt.includes(part));
  assert.ok(markingPrompt({ ...job, answers: "/s/already.pdf" }).includes("My answers: /s/already.pdf"));
  assert.ok(!markingPrompt({ ...job, answers: "/s/already.pdf" }).includes("Save a copy"));
});

test("finished papers distinguish missing evidence, consequential errors and subsequent practice", () => {
  const job = { course: "Calculus", title: "2022 01 January Test", total: 40, folder: "/s", saveTo: "/s/r.typ", saveBlitzTo: "/s/b.typ", scriptPath: "/s/script.pdf", questions: "/s/q.pdf", solutions: "/s/a.pdf" };
  const prompt = markingPrompt(job);
  assert.ok(prompt.startsWith('Name this chat "Calculus 2022 Jan".'));
  for (const part of ["Check the script path", "page seems missing", "your own split", "credit correct follow-through",
    "upsolving separate", "last correct line", "omit the quote", "excluding subtotals", "add up to 40"]) assert.ok(prompt.includes(part), part);
  const saved = markingPrompt({ ...job, answers: "/s/answers.pdf", solutions: undefined });
  assert.doesNotMatch(saved, /Check the script path|quote the solutions/);
  assert.match(saved, /Keep that file unchanged/);
});
