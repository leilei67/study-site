import assert from "node:assert/strict";
import test from "node:test";
import { levelOf } from "../src/lib/levels.ts";
import { levelHistory } from "../src/lib/profile-stats.ts";
import { dayOf, dayRange, duration, fit, guessAfter, guessBlocks, LEFT, OPENED, quarterEnd, SOLUTIONS, splitBlocks, STUDY_PAGE, studyWork, totalHours } from "../src/lib/study-time.ts";

const every5 = (from, to, place) => Array.from({ length: (to - from) / 5 }, (_, i) => [from + 5 * i, place]);
const isUnit = (place) => ["A06", "C07"].includes(place);

const times = (pings) => guessBlocks(pings).map((b) => [b.from, b.to]);
const block = (from, to, places = {}) => ({ from, to, places });

test("steady activity is one block, on quarters of an hour", () => {
  assert.deepEqual(times(every5(900, 990, "A06")), [[900, 990]]);
  assert.deepEqual(times(every5(914, 989, "A06")), [[915, 990]]);
});

test("a gap of up to 45 minutes is work on paper, and a longer one is a break", () => {
  assert.deepEqual(times([[0, "A06"], [45, "A06"], [70, "A06"]]), [[0, 75]]);
  assert.deepEqual(times([[0, "A06"], [10, "A06"], [56, "A06"], [66, "A06"]]), [[0, 15], [60, 75]]);
});

test("work on a paper after opening its questions counts when I come back to it within three hours", () => {
  const paper = "Analysis 2020 January Test", open = (at) => [at, paper, OPENED];
  assert.deepEqual(guessBlocks([open(600), [710, paper]]), [{ from: 600, to: 720, places: { [paper]: 115 } }]);
  assert.deepEqual(times([open(600), [620, paper], [710, paper]]), [[600, 720]]); // I looked at its page in between
  assert.deepEqual(times([open(600), [710, "A06"]]), []); // something else: I may have stopped long ago
  assert.deepEqual(times([[600, paper], [710, paper]]), []); // its questions were never open
  assert.deepEqual(times([open(600), [605, "A06"], [700, paper]]), [[600, 615]]);
  assert.deepEqual(times([open(600), [781, paper]]), []);
});

test("coming back to a paper counts even if I look at others in the same minute", () => {
  const paper = "Calculus 2022 January Test", others = ["Calculus 2020 January Test", "Haskell 2021 January Test"].map((place) => [663, place]);
  assert.deepEqual(guessBlocks([[600, paper], [600, paper, OPENED], [663, paper], ...others, [665, paper], [670, paper]]), [{ from: 600, to: 675, places: { [paper]: 73 } }]);
});

test("after the solutions, a paper is no longer being worked on, even if its questions are opened again for marking", () => {
  const paper = "Analysis 2022 January Test", open = (at) => [at, paper, OPENED];
  assert.deepEqual(times([open(600), [720, paper, SOLUTIONS], open(721), [740, paper], [860, paper]]), [[600, 750]]);
  assert.deepEqual(times([open(600), [720, paper, SOLUTIONS], [765, paper]]), [[600, 765]]); // a short gap still counts
});

test("a handout I leave is not being worked on until I come back", () => {
  const read = (at) => [at, "L07", OPENED];
  assert.deepEqual(times([read(600), read(630), read(750)]), [[600, 750]]); // it stayed on the screen while I wrote
  assert.deepEqual(times([read(600), read(630), [630, "L07", LEFT], read(750), read(780)]), [[600, 630], [750, 780]]);
  assert.deepEqual(times([read(600), [630, "L07", LEFT], read(660)]), [[600, 660]]); // a short look elsewhere
  assert.deepEqual(times([read(600), [630, "L07", LEFT], read(631), read(750)]), [[600, 750]]);
});

test("changing page soon after is noted, but passing through pages is not studying", () => {
  assert.deepEqual(times([[600, "A06"], [601, "C07"], [602, "A06"], [604, "C07"]]), []);
  assert.deepEqual(guessBlocks([[600, "A06"], [602, "C07"], [602, "A07"], [630, "A07"]]), [{ from: 600, to: 630, places: { A07: 33 } }]); // the last of a minute
});

test("a time is said in hours and minutes", () => {
  assert.deepEqual([0.75, 2, 1.5, 0, 1.999].map(duration), ["45m", "2h", "1h 30m", "0m", "2h"]);
});

test("a glance is not studying, and the order of the signs does not matter", () => {
  assert.deepEqual(times([[306, "C07"], [0, "A06"]]), []);
  assert.deepEqual(times([[60, "A06"], [0, "A06"], [30, "A06"]]), [[0, 60]]);
  assert.deepEqual(guessBlocks([]), []);
});

test("a day runs from 4 am to 4 am", () => {
  assert.equal(dayOf(new Date(2026, 11, 25, 1, 30)), "2026-12-24");
  assert.equal(dayOf(new Date(2026, 11, 25, 4, 0)), "2026-12-25");
  assert.equal(dayOf(new Date(2027, 0, 1, 3, 59)), "2026-12-31");
});

test("blocks at either end of a day stay inside it", () => {
  const [open, close] = dayRange("2026-12-24");
  assert.equal(close - open, 24 * 60);
  for (const pings of [[[open, ""], [open + 6, ""]], [[close - 7, ""], [close - 1, ""]]]) {
    const [b] = guessBlocks(pings);
    assert.ok(b.from >= open && b.to <= close && b.to > b.from, JSON.stringify(b));
  }
});

test("what I do after saving today is added to what I saved", () => {
  const before = every5(600, 660, "A06"), seen = 655, saved = [block(600, 630, { A06: 1 })]; // the guess went to 11:00, and I made it end at 10:30
  assert.deepEqual(guessAfter(saved, before, seen), []); // nothing new, and what I took away stays away
  assert.deepEqual(guessAfter([], before, seen), []);
  assert.deepEqual(guessAfter(saved, [...before, ...every5(780, 840, "C07")], seen), [block(780, 840, { C07: 60 })]);
  assert.deepEqual(guessAfter(saved, [...before, ...every5(660, 720, "C07")], seen).map((b) => [b.from, b.to]), [[660, 720]]); // I went straight on
  assert.deepEqual(guessAfter([], every5(780, 840, "C07"), 0), [block(780, 840, { C07: 60 })]); // nothing was noticed before I saved
});

test("a guess after saving leaves out the time of saved blocks", () => {
  const pings = every5(600, 720, "A06"), times = (saved) => guessAfter(saved, pings, 0).map((b) => [b.from, b.to]);
  assert.deepEqual(times([block(630, 660)]), [[600, 630], [660, 720]]);
  assert.deepEqual(times([block(690, 780), block(540, 615)]), [[615, 690]]);
  assert.deepEqual(times([block(540, 780)]), []);
  assert.deepEqual(guessAfter([block(630, 660)], pings, Infinity), []); // saved before `seen` was kept
});

test("today goes to the end of this quarter of an hour", () => {
  assert.deepEqual([600, 614.9, 615].map(quarterEnd), [615, 615, 630]);
});

test("the hours of the blocks are shared by the time spent on each unit", () => {
  const paper = "Analysis 2020 January Test";
  assert.deepEqual(splitBlocks([block(0, 120, { A06: 30, [paper]: 30 }), block(180, 240, { C07: 5 })], isUnit), { A06: 1, "": 1, C07: 1 });
  assert.deepEqual(splitBlocks([block(0, 90)], isUnit), { "": 1.5 }); // added by hand, on nothing in particular
  assert.deepEqual(splitBlocks([], isUnit), {});
});

test("a pasted block goes after the one already there, and is cut short at the next", () => {
  const day = [block(600, 690), block(780, 840)]; // 10:00 to 11:30 and 13:00 to 14:00
  assert.deepEqual(fit(day, 720, 60, 1440), { from: 720, to: 780 });
  assert.deepEqual(fit(day, 600, 90, 1440), { from: 690, to: 780 }); // pasted on the first
  assert.deepEqual(fit([...day, block(690, 780)], 615, 90, 1440), { from: 840, to: 930 });
  assert.deepEqual(fit([], 1410, 90, 1440), { from: 1410, to: 1440 });
  assert.equal(fit([block(600, 1440)], 700, 90, 1440), null);
});

test("time covered by two blocks counts once", () => {
  assert.equal(totalHours(splitBlocks([block(60, 180), block(0, 120), block(90, 100)], isUnit)), 3);
});

test("confirmed hours earn ♥ on their day, on units and elsewhere", () => {
  const unit = { code: "A06", book: "Analysis", mode: "uni", target: [4, 9], problems: [{ code: "A", title: "A", D: 1, points: 4 }] };
  const work = studyWork([{ day: "2026-12-23", split: { A06: 3, "": 1 } }, { day: "2026-12-24", split: null }, { day: "2026-12-22", split: {} }]);
  assert.deepEqual(work.map((w) => [w.unit, w.hours, dayOf(w.createdAt)]), [["A06", 3, "2026-12-23"], ["", 1, "2026-12-23"]]);
  assert.deepEqual(levelHistory([unit], work, []).map((h) => [h.at.getDate(), h.level]), [[23, 2]]); // 4♥ is level 2
  assert.equal(levelOf([], 0, 4).meters[1].total, 4);
});

test("only study pages count", () => {
  for (const path of ["/unit/A06", "/pdf/A06", "/arch/GAPPY/hint/20", "/papers/Analysis/2020%2001%20January%20Test", "/files/read/PPQs/Analysis/2020%20January%20Test/a.pdf"]) assert.ok(STUDY_PAGE.test(path), path);
  for (const path of ["/", "/arch", "/papers", "/papers/add", "/files", "/profile", "/settings", "/units"]) assert.ok(!STUDY_PAGE.test(path), path);
});
