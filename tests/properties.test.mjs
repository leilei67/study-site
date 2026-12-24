import assert from "node:assert/strict";
import test from "node:test";
import { linkProperties } from "../src/lib/properties.ts";
import pages from "../src/lib/property-pages.json" with { type: "json" };

const book = "A Beautiful Journey Through Olympiad Geometry";
const link = (text) => linkProperties(text, book, "test");

test("each citation has a unique target and the range matches all textbook pages", () => {
  const { html, popovers } = link("Property 2.1, then Properties 2.1–4.5.");
  assert.deepEqual(popovers.map((p) => p.id), ["test-0", "test-1"]);
  for (const p of popovers) assert.ok(html.includes('popovertarget="' + p.id + '"'));
  assert.deepEqual(popovers[1].entries.map(([number]) => number), Object.keys(pages));
});

test("the unit shorthand, alternatives and ranges resolve in book order", () => {
  const { popovers } = link("(2.1–2.3, 2.6), Property 3.1/3.2, property 4.4 or 4.5.");
  assert.deepEqual(popovers.map((p) => p.entries.map(([number]) => number)), [
    ["2.1", "2.2", "2.3", "2.6"], ["3.1", "3.2"], ["4.4", "4.5"],
  ]);
});

test("ignore unrelated numbers, other books, unknown ranges, links and math", () => {
  const source = String.raw`Example 2.1, (2.1 cm), Property 2.100, Property 2.1.1,
    Properties 2.1–2.30, 2.5. \( (2.1) \) \[ \text{Property 3.2} \]
    <a href="Property 2.1">Property 2.1</a><code>Property 3.1</code>`;
  assert.equal(link(source).html, source);
  assert.equal(linkProperties("Property 2.1", "Another book", "id").html, "Property 2.1");
  const once = link("Property 2.1").html;
  assert.equal(link(once).html, once);
});
