import type { PaperName } from "../paper-files.ts";

export const transcriptHref = (paper: PaperName) =>
  "/ai/transcript/" + encodeURIComponent(paper.course) + "/" + encodeURIComponent(paper.title);

export const partAnchor = (part: string) => "part-" + encodeURIComponent(part.trim()).replaceAll("%","_");

// The renderer already sanitised the Typst output. Only annotate plain part headings, never the student's text.
export function indexTranscript(html: string) {
  const links = new Map<string,string>();
  const body = html.replace(/<h4>([^<]+?) (?:\[p\. \d+\]|<a class="script-page"[^>]*>Script p\. \d+<\/a>)<\/h4>/g,
    (heading, part: string) => {
      const id = partAnchor(part);
      if (links.has(id) || !/^[\w .()_-]+$/.test(part)) return heading;
      links.set(id,part);
      return heading.replace("<h4>", '<h4 id="' + id + '">');
    });
  return {body,links};
}
