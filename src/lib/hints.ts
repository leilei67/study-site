import type { Hint } from "./content";

// The unit exporter stores all follow-ups together. Only clues belong in hint navigation.
export function groupHints(hints: Hint[]) {
  const main: Hint[] = [], alternative: Hint[] = [], extensions: Hint[] = [];
  const proofs: { title: string; html: string }[] = [];
  for (const h of hints) {
    if (h.pct <= 100) main.push(h);
    else if (h.kw.startsWith("Alternative · ")) alternative.push({ ...h, kw: h.kw.slice("Alternative · ".length) });
    else if (h.kw.startsWith("Second solution · ")) proofs.push({ title: h.kw.slice("Second solution · ".length), html: h.html });
    else extensions.push(h);
  }
  return { main, alternative, extensions, proofs };
}

export function hintLabel(h: Hint) {
  if (h.pct === 0 && h.kw === "diagram") return "Diagram";
  return h.kw.startsWith("Answer to ") ? h.kw : `Hint ${h.pct}%`;
}
