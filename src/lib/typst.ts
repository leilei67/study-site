// My reflections and the examiner's reports are Typst files. Typst itself turns them into HTML, with the maths as MathML.
import { execFile } from "node:child_process";
import { escape } from "./latex.ts";
import { scriptLinks } from "./paper-marking.ts";

const PREAMBLE = "#set heading(offset: 1)\n"; // "=" is a section below the page's own h2
// Nothing in the file can read other files here: this folder is always empty on a Mac.
const ARGS = ["compile", "--features", "html", "--format", "html", "--diagnostic-format", "short", "--root", "/var/empty", "-", "-"];

function compile(source: string): Promise<{ html: string } | { error: string }> {
  return new Promise((resolve) => {
    const env = { ...process.env, PATH: [process.env.PATH, "/opt/homebrew/bin", "/usr/local/bin"].join(":") };
    const child = execFile("typst", ARGS, { env, timeout: 10_000, maxBuffer: 20_000_000 }, (failed, html, stderr) => {
      if (!failed) return resolve({ html });
      if (failed.code === "ENOENT") return resolve({ error: "Typst is not installed. Run: brew install typst" });
      const m = stderr.match(/:(\d+):\d+: error: (.*)/), line = m && (PREAMBLE + source).split("\n")[Number(m[1]) - 1]?.trim();
      resolve({ error: m ? `${m[2]}${line ? `, in the line “${line}”` : ""}` : "Typst could not read this file" });
    });
    child.stdin?.on("error", () => {}); // it exited before reading everything; the callback reports why
    child.stdin?.end(PREAMBLE + source);
  });
}

const TAGS = new Set(("p br hr ul ol li dl dt dd h3 h4 h5 h6 strong em s u sub sup mark code pre blockquote span div table thead tbody tfoot tr th td " +
  "math mrow mi mo mn mtext mspace msub msup msubsup munder mover munderover mmultiscripts mprescripts mfrac msqrt mroot mtable mtr mtd mpadded mphantom mstyle").split(" "));
const ATTRS = new Set(("start value colspan rowspan class display stretchy lspace rspace width height depth voffset accent accentunder mathvariant " +
  "fence form separator largeop movablelimits symmetric minsize maxsize linethickness displaystyle scriptlevel").split(" "));

/** Only text, tables and maths. Typst can also write any tag it is asked to, and links to anywhere. */
const clean = (html: string) => html.replace(/<(\/?)([a-z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|</gi, (_all, close, tag, attrs, empty) => {
  if (!tag) return "&lt;";
  if (!TAGS.has(tag)) return "";
  const kept = [...attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].filter((a) => ATTRS.has(a[1])).map((a) => ` ${a[1]}="${a[2] ?? ""}"`);
  return `<${close}${tag}${kept.join("")}${empty}>`; // MathML needs the slash of <mspace/>, or the rest goes inside it
});

/** A Typst file as HTML for the page, in the shape feedbackHtml gives an older report. If it does not compile: why, and its source. */
export async function typstHtml(source: string, script?: string): Promise<string> {
  if (!source.trim()) return "";
  const result = await compile(source);
  if ("error" in result) return `<p class="mark-error">Typst error: ${escape(result.error)}</p><pre>${escape(source)}</pre>`;
  return clean(result.html.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] ?? "")
    .replace(/<table>/g, '<div class="table-scroll"><table class="t">').replace(/<\/table>/g, "</table></div>")
    .replace(/<tr><td([^>]*)>([\s\S]*?)<\/td>/g, '<tr><th scope="row"$1>$2</th>')
    .replace(/<mo>([|‖])<\/mo>/g, '<mo lspace="0.08em" rspace="0.08em">$1</mo>') // Chrome lets the bars of abs() touch the letters
    .replace(/<math display="block">[\s\S]*?<\/math>/g, '<div class="table-scroll">$&</div>')
    .replace(/<h[3-6]>[\s\S]*?<\/h[3-6]>/g, (heading) => scriptLinks(heading, script));
}
