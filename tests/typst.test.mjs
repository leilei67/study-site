import assert from "node:assert/strict";
import test from "node:test";
import { markingPrompt, readMarking } from "../src/lib/paper-marking.ts";
import { typstHtml } from "../src/lib/typst.ts";

const SCRIPT = "/files/open/PPQs/a.pdf";

test("the report the prompt asks for compiles, with its table, quote, script link and sections", async () => {
  const prompt = markingPrompt({ course: "Analysis", title: "Specimen paper", total: 40, saveTo: "/s/r.typ", questions: "/s/q.pdf" });
  // The structure in the prompt, with its placeholders filled in.
  const report = prompt.slice(prompt.indexOf("Mark: <"), prompt.indexOf("Include every part")).replace("<my marks>", "20").replace(/<[^<>]+>/g, "3");
  const { mark, feedback } = readMarking(report), html = await typstHtml(feedback, SCRIPT);
  assert.deepEqual(mark, { score: 20, total: 40 });
  assert.ok(html.includes('<div class="table-scroll"><table class="t"><thead><tr><th>Part</th>'), html);
  assert.ok(html.includes('<tr><th scope="row">3</th><td>3</td>') && html.includes('<th scope="row"><strong>Total</strong></th>'));
  assert.ok(html.includes("<blockquote>") && html.includes(`href="${SCRIPT}#page=1">Script p. 1</a></h4>`));
  assert.equal(html.split(/(?=<h3>)/).length, 4); // the summary and three sections
  assert.ok(!(await typstHtml(feedback)).includes("href="));
});

test("maths is MathML, and Haskell's $ in code is not maths", async () => {
  const html = await typstHtml("The gap is $|b_k-b_(j-1)|$ for $n <= N$, `f $ x`\n$ sum_(n=1)^oo 1/n^2 $");
  assert.ok(html.includes("<msub>") && html.includes("<mo>≤</mo>") && html.includes("<code>f $ x</code>"));
  assert.ok(html.includes('<div class="table-scroll"><math display="block">') && !html.includes("mark-error"));
  assert.ok((await typstHtml("$a quad b$")).includes('<mspace width="1em"/><mi>'));
  assert.equal(await typstHtml(" \n"), "");
});

test("a mistake is explained and the text stays readable", async () => {
  const html = await typstHtml("Fine.\nBad $epsilom < 1$ here.");
  assert.ok(html.includes("unknown variable: epsilom, in the line “Bad $epsilom &lt; 1$ here.”"), html);
  assert.ok(html.includes("<pre>Fine.\nBad $epsilom &lt; 1$ here.</pre>"));
});

test("a file cannot add scripts, links or handlers, or read other files", async () => {
  const html = await typstHtml(`#html.elem("script")[alert(1)] #html.elem("img", attrs: (src: "x", onerror: "alert(1)")) #link("javascript:alert(1)")[go]
#html.elem("p", attrs: (onclick: "alert(1)", title: "a>b<img src=x>"))[text] #html.elem("style", "a<b/onload=x>c")`);
  assert.ok(html.includes("go") && html.includes("text"));
  assert.doesNotMatch(html, /<(?!\/?(?:p|div)>)|onclick|onerror|javascript:/, html);
  assert.match(await typstHtml('#read("/etc/hosts")'), /mark-error.*file not found/);
});
