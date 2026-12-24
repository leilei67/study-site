import assert from "node:assert/strict";
import test from "node:test";
import * as L from "../src/lib/learner/core.ts";

const day = (n) => new Date(Date.UTC(2027, 0, n)).toISOString();
const fresh = () => L.emptyProfile("Ann", "Year 7 pupil");
const ev = (source, result, topic = "Limits") => ({ course: "Analysis", topic, source, result });
const turn = (o = {}) => ({ approach: { id: "", text: "" }, previous: "unclear", gaps: [], closed: [], ...o });
const at = (key, previousKey = "", previousApproach = "") => ({ course: "Analysis", source: "q1", key, previousKey, previousApproach });

test("the same question counts once, with its latest result, and can be taken back", () => {
  let p = L.recordResult(fresh(), ev("q1", "stuck"), day(1));
  p = L.recordResult(p, ev("q1", "solved-hints"), day(2));
  assert.deepEqual(p.evidence.map((e) => e.result), ["solved-hints"]);
  assert.equal(L.recordResult(p, ev("q1", null), day(3)).evidence.length, 0);
});

test("a topic is secure only after two unaided solves on different days, and a miss reopens it", () => {
  let p = L.recordResult(fresh(), ev("q1", "solved"), day(1));
  assert.equal(L.topicStates(p)[0].state, "learning");
  assert.equal(L.topicStates(L.recordResult(p, ev("q2", "solved"), day(1)))[0].state, "learning");
  p = L.recordResult(p, ev("q2", "solved"), day(3));
  assert.equal(L.topicStates(p)[0].state, "secure");
  p = L.recordResult(p, ev("q3", "stuck"), day(4));
  assert.equal(L.topicStates(p)[0].state, "shaky");
});

test("an explanation is credited when the next message shows it worked; my own vote wins", () => {
  let { profile: p, approachId: id } = L.applyTurn(fresh(), turn({ approach: { id: "", text: "Small numeric case before the general proof" } }), at("m1"), day(1));
  p = L.applyTurn(p, turn({ previous: "worked" }), at("m2", "m1", id), day(1)).profile;
  assert.deepEqual(L.counts(p.approaches[0]), { worked: 1, failed: 0 });
  p = L.vote(p, id, "m1", false);
  p = L.applyTurn(p, turn({ previous: "worked" }), at("m3", "m1", id), day(1)).profile;
  assert.deepEqual(L.counts(p.approaches[0]), { worked: 0, failed: 1 });
  const again = L.applyTurn(p, turn({ approach: { id: "", text: "small numeric case, before the general proof" } }), at("m4"), day(2));
  assert.equal(again.approachId, id, "nearly the same wording is the same approach");
  assert.equal(L.applyTurn(p, turn({ approach: { id: "made-up", text: "" } }), at("m5"), day(2)).approachId, "");
});

test("gaps are merged when repeated, closed when fixed, and reopened when they return", () => {
  const gap = { topic: "Limits", text: "Swaps the order of the quantifiers" };
  let p = L.applyTurn(fresh(), turn({ gaps: [gap] }), at("m1"), day(1)).profile;
  p = L.applyTurn(p, turn({ gaps: [gap] }), { ...at("m2"), source: "q2" }, day(2)).profile;
  assert.equal(p.gaps.length, 1);
  assert.deepEqual(p.gaps[0].seen, ["q1", "q2"]);
  p = L.applyTurn(p, turn({ closed: [p.gaps[0].id] }), at("m3"), day(3)).profile;
  assert.equal(p.gaps[0].closed, day(3));
  assert.ok(!L.brief(p, { course: "Analysis", topic: "Limits" }).includes("quantifiers"));
  assert.equal(L.applyTurn(p, turn({ gaps: [gap] }), at("m4"), day(4)).profile.gaps[0].closed, null);
});

test("the brief stays small however much is remembered, and puts this topic first", () => {
  let p = { ...fresh(), prefs: "Use pictures." };
  for (let i = 0; i < 400; i++) {
    p = L.recordResult(p, ev(`q${i}`, "stuck", `Topic ${i}`), day(1 + (i % 20)));
    p = L.applyTurn(p, turn({ gaps: [{ topic: `Topic ${i}`, text: `gap${i} ${"x".repeat(i % 90)} word${i * 7}` }],
      approach: { id: "", text: `way${i} thing${i * 3} idea${i * 5}` } }), at(`m${i}`), day(1)).profile;
  }
  const b = L.brief(p, { course: "Analysis", topic: "Topic 7" });
  assert.ok(b.length <= L.BRIEF_MAX, `${b.length}`);
  assert.ok(b.includes("Year 7 pupil") && b.includes("Use pictures.") && b.includes("gap7 "));
});

test("a playbook carries what worked but nothing about the person", () => {
  let { profile: p, approachId: id } = L.applyTurn({ ...fresh(), prefs: "secret pref" }, turn({
    gaps: [{ topic: "Limits", text: "secret gap" }], approach: { id: "", text: "Draw the graph first" } }), at("m1"), day(1));
  p = L.vote(L.recordResult(p, ev("q1", "stuck", "secret topic"), day(1)), id, "m1", true);
  const file = JSON.stringify(L.playbook(p));
  assert.ok(!/secret|Ann|Year 7|q1|m1/.test(file), file);
  const bob = L.importFile(L.emptyProfile("Bob", "Age 11"), file);
  assert.equal(bob.name, "Bob");
  assert.deepEqual(L.counts(bob.approaches[0]), { worked: 0, failed: 0 });
  assert.match(L.brief(bob, { course: "Geometry", topic: "Angles" }), /Draw the graph first.*other learners/);
  // One experience of his own outweighs any number of imported ones, good or bad.
  const strong = L.importFile(bob, JSON.stringify({ kind: "teaching-playbook", version: 1, approaches: [{ text: "Draw the graph first", worked: 99, failed: 0 }] }));
  const own = L.applyTurn(strong, turn({ approach: { id: "", text: "Ask him to teach it back" } }), at("b0"), day(1));
  assert.match(L.brief(L.vote(own.profile, own.approachId, "b0", true), { course: "", topic: "" }), /teach it back[\s\S]*Draw the graph/);
  const no = L.vote(strong, bob.approaches[0].id, "b1", false);
  assert.match(L.brief(no, { course: "Geometry", topic: "Angles" }), /avoid[\s\S]*Draw the graph first/i);
  assert.equal(L.importFile(bob, file).approaches.length, 1, "importing twice changes nothing");
});

test("a full profile survives export and import, and bad files are refused", () => {
  let p = L.recordResult(fresh(), ev("q1", "solved"), day(1));
  p = L.applyTurn(p, turn({ gaps: [{ topic: "Limits", text: "Forgets N depends on epsilon" }], approach: { id: "", text: "Start from a picture" } }), at("m1"), day(1)).profile;
  assert.deepEqual(L.importFile(L.emptyProfile("", ""), JSON.stringify(p)), p);
  assert.deepEqual(L.importFile(p, JSON.stringify(p)), p);
  for (const bad of ["", "[]", "{}", '{"kind":"learner-profile","version":99}']) assert.throws(() => L.importFile(p, bad), /not a/i);
  const odd = L.importFile(fresh(), JSON.stringify({ kind: "learner-profile", version: 1, evidence: [{ result: "admin" }, null], gaps: 3, approaches: [{ text: "ok", trials: { a: { ok: "x" } } }] }));
  assert.deepEqual([odd.evidence.length, odd.gaps.length, odd.approaches.length], [0, 0, 1]);
});

test("a repeated question is recognised despite spacing and LaTeX differences", () => {
  const q = "Let $f:[a,b]\\to\\mathbb{R}$ be continuous. Prove that $f$ is bounded and attains its bounds.";
  assert.ok(L.similarity(q, "Let $f : [a,b] \\to \\mathbb R$ be continuous.  Prove that f is bounded, and attains its bounds.") > L.SAME);
  assert.ok(L.similarity(q, "Let $V$ be a vector space. Prove that every spanning set contains a basis.") < 0.5);
});
