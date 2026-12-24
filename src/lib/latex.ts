// Text with LaTeX between dollars, as an AI or I wrote it. Plain functions.
export const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$]+?)\$|\\\(([\s\S]+?)\\\)/g;

/** Plain text with LaTeX between dollars -> the escaped HTML with \( \) and \[ \] that renderMath takes. */
export function textToHtml(text: string): string {
  const prose = (s: string) => escape(s).replace(/\n/g, "<br>");
  let out = "", pos = 0;
  for (const m of text.matchAll(MATH)) {
    const display = m[1] ?? m[2], inline = m[3] ?? m[4];
    out += prose(text.slice(pos, m.index)) + (display !== undefined ? `\\[${escape(display)}\\]` : `\\(${escape(inline)}\\)`);
    pos = m.index + m[0].length;
  }
  return out + prose(text.slice(pos));
}
