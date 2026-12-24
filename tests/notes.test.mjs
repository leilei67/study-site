import assert from "node:assert/strict";
import test from "node:test";
import { citedIn, closest, linkNotes, parseCards } from "../src/lib/note-cards.ts";

const file = `CHAPTER = "5"
DECK = "Analysis::Ch 5 – Continuity"
PDF = "_Analysis 1.pdf"               # media file
CARDS = [
dict(num="5.35", kind="Theorem", name="bounds are attained", sec="5.4", page=36,
prompt=r"""$f$ continuous on $[a,b]$. Then?""",
stmt=r"""$f$ is <b>bounded</b> and attains its bounds; $x < 1$ and $y > 0$ stay. ([[Def 5.14]])""",
notes=r"""closed AND bounded!"""),
dict(num="5.9", kind="Example", name="1", sec="5.1", page=27, prompt=r"""Compute $lim$""", stmt=r"""One"""),
dict(num="5.9", kind="Example", name="2", sec="5.1", page=28, stmt=r"""Two"""),
dict(num="107.4", kind="Mistake", sec="7", page=43, prompt=r"""Is a pointwise limit continuous?""", stmt=r"""No, check uniform convergence."""),
]
`;

test("card files are read with their page, PDF and my own notes", () => {
  const cards = parseCards(file);
  assert.deepEqual(cards.map((c) => c.id), ["Thm 5.35", "Ex 5.9", "Mistake 107.4"]);
  const [thm, ex] = cards;
  assert.equal(thm.text, "$f$ continuous on $[a,b]$. Then? $f$ is bounded and attains its bounds; $x < 1$ and $y > 0$ stay. (Def 5.14)");
  assert.deepEqual([thm.kind, thm.num, thm.name, thm.page, thm.pdf, thm.mine], ["Theorem", "5.35", "bounds are attained", 36, "_Analysis 1.pdf", "closed AND bounded!"]);
  assert.match(ex.text, /One[\s\S]*Two/);
});

test("the closest results come first, and a named one always comes", () => {
  const cards = parseCards(file);
  assert.equal(closest(cards, "Show the function is bounded and attains its bounds", 1)[0].id, "Thm 5.35");
  assert.equal(closest(cards, "why does mistake 107.4 matter", 1)[0].id, "Mistake 107.4");
  assert.equal(closest(cards, "what does theorem 5.35 say?", 1)[0].id, "Thm 5.35");
  assert.deepEqual(closest(cards, "zzz", 3), []);
});

test("only results that exist count as cited", () => {
  const cards = parseCards(file);
  assert.deepEqual(citedIn("Use [[Thm 5.35]], then [[Thm 9.99]] and [[Thm 5.35]].", cards).map((c) => c.id), ["Thm 5.35"]);
});

test("cards keep their deck and their unrendered text, one part per card", () => {
  const [thm, ex] = parseCards(file);
  assert.equal(thm.deck, "Analysis::Ch 5 – Continuity");
  assert.match(thm.parts[0].stmt, /<b>bounded<\/b>.*\[\[Def 5\.14\]\]/);
  assert.deepEqual(ex.parts.map((p) => p.name), ["1", "2"]);
});

test("references in unit HTML link to their result, however the kind is written", () => {
  const cards = parseCards(file), linked = (html) => [...linkNotes(html, "analysis", cards).matchAll(/data-note="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(linked("By <b>Theorem 5.35</b> (Thm 5.35, Thrm. 5.35) and Example 5.9."),
    [["Thm 5.35", "Theorem 5.35"], ["Thm 5.35", "Thm 5.35"], ["Thm 5.35", "Thrm. 5.35"], ["Ex 5.9", "Example 5.9"]]);
  assert.match(linkNotes("Thm 5.35", "analysis", cards), /href="\/notes\/analysis#page=36"/);
});

test("other kinds, unknown numbers, links, code and maths stay as they are", () => {
  const html = String.raw`SER Example 5.35, Def 5.9, Thm 5.351, Thm 5.35.1, Thm 9.9, (5.35), \(\text{Thm 5.35}\) <a href="x">Thm 5.35</a> <code>Thm 5.35</code>`;
  assert.equal(linkNotes(html, "analysis", parseCards(file)), html);
});
