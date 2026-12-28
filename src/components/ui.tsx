import type { Problem } from "@/lib/content";
import { textToHtml } from "@/lib/latex";
import { renderMath } from "@/lib/rich";

/** Plain text with $LaTeX$, as Claude or I wrote it. */
export function LatexText({ text, className }: { text: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: renderMath(textToHtml(text)) }} />;
}

export function Weight({ p, suit = "♣" }: { suit?: string; p: Pick<Problem, "points" | "required" | "useful"> }) {
  const useful = p.useful && !p.required && suit === "♠";
  const style = p.required ? " req" : useful ? " useful" : "";
  const title = p.required ? "Important problem" : useful ? "Useful supplementary problem" : undefined;
  return <span className={"weight" + style} title={title}>[{p.points}{suit}]</span>;
}

/** Progress toward the unit target: tick at t1 (~40% of the unit's clubs, enough to move on) and t2 (stretch). */
export function ClubBar({ clubs, target, total, suit = "♣" }: { suit?: string; clubs: number; target: [number, number]; total: number }) {
  const pct = (x: number) => `${Math.min(100, (100 * x) / Math.max(total, 1))}%`;
  return (
    <div className="bar" title={`${clubs}${suit} of ${total}${suit} (target ${target[0]}${suit}, stretch ${target[1]}${suit})`}>
      <div className={`fill${clubs >= target[0] ? " done" : ""}`} style={{ width: pct(clubs) }} />
      <div className="tick" style={{ left: pct(target[0]) }} />
      <div className="tick t2" style={{ left: pct(target[1]) }} />
    </div>
  );
}

export function fmtDate(d: Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
