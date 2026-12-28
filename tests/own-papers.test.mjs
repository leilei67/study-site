import assert from "node:assert/strict";
import test from "node:test";
import { goodNames, guessPaper, guessPapers } from "../src/lib/own-papers.ts";
import { chatName, shortName } from "../src/lib/paper-marks.ts";

test("a paper is recognised by the name it was downloaded with", () => {
  for (const [file, course, title, kind] of [
    ["9618_w24_qp_13.pdf", "Computer Science", "2024 November Paper 13", "Questions"],
    ["0580_s23_ms_42.pdf", "Maths", "2023 June Paper 42", "Solutions"],
    ["9709_s23_er.pdf", "Maths", "2023 June", ""],
    ["9ma0-01-que-20230607.pdf", "Maths", "2023 June Paper 1", "Questions"],
    ["9ma0-01-rms-20230817.pdf", "Maths", "2023 June Paper 1", "Solutions"],
    ["AQA-74083BD-MS-JUN23.PDF", "Physics", "2023 June Paper 3BD", "Solutions"],
    ["2406 9FM0-3B A level Further Statistics 1 - June 2024 mark scheme (pdf) (1).pdf", "Further Maths", "2024 June Further Statistics 1", "Solutions"],
    ["0s2-9FM0-3D-Decision-1-Mock-Set-2-Answer-Booklet-pdf-1.pdf", "Further Maths", "Decision 1 Mock Set 2", ""],
    ["June 2019 QP - Paper 1 Edexcel Pure Maths A-level.pdf", "", "2019 June Paper 1 Pure Maths", "Questions"],
    ["June 2018 MS.pdf", "", "2018 June", "Solutions"],
    ["TMUA-2019-paper-2-worked-answers.pdf", "TMUA", "2019 Paper 2", "Solutions"],
    ["2022 STEP 2.pdf", "STEP", "2022 STEP 2", "Questions"],
    ["Analysis - 2025 05 May Exam - Solutions with Comments.pdf", "Analysis", "2025 05 May Exam", "Solutions"],
    ["2025 05 May Exam - Questions.pdf", "", "2025 05 May Exam", "Questions"],
    ["试卷.pdf", "", "Paper", "Questions"],
  ]) assert.deepEqual(guessPaper(file), { course, title, kind }, file);
});

test("every guess can be the name of a folder, and nothing outside the library can", () => {
  for (const file of ["../../x.pdf", ".hidden.pdf", "a/b: c?.pdf", "~.pdf", `${"long ".repeat(60)}.pdf`]) assert.ok(goodNames("Maths", guessPaper(file).title), file);
  for (const [course, title] of [["..", "x"], ["", "x"], ["a/b", "x"], ["Maths", ".."], ["Maths", "a/b"], ["Maths", ""], ["Maths", "a\nb"]]) assert.ok(!goodNames(course, title), `${course} ${title}`);
});

test("a second copy is left out, and another paper of the same name is kept apart", () => {
  const files = [["June 2018 QP (1).pdf", 10], ["June 2018 QP (2).pdf", 20], ["June 2018 QP.pdf", 10], ["June 2018 MS.pdf", 5]].map(([name, size]) => ({ name, size }));
  assert.deepEqual(guessPapers(files).map((g) => [g.title, g.kind]), [["2018 June", "Questions"], ["2018 June (2)", "Questions"], ["2018 June", ""], ["2018 June", "Solutions"]]);
});

test("papers of one year are told apart, and so are their chats", () => {
  assert.equal(shortName("2024 June Paper 2"), "2024 June Paper 2");
  assert.equal(chatName("Maths", "2024 June Paper 2"), "Maths 2024 June Paper 2");
  assert.equal(chatName("Maths", "2024 January Paper 1"), "Maths 2024 January Paper 1");
  assert.equal(shortName("2024 January Test"), "2024");
});
