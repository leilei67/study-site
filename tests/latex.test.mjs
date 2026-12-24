import assert from "node:assert/strict";
import test from "node:test";
import { textToHtml } from "../src/lib/latex.ts";

test("text is escaped, and only maths between dollars becomes maths", () => {
  assert.equal(textToHtml("If $a<b$ then <script>\n$$x & y$$"), "If \\(a&lt;b\\) then &lt;script&gt;<br>\\[x &amp; y\\]");
  assert.equal(textToHtml("costs $5"), "costs $5");
});
