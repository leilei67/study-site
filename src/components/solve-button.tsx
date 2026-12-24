import { markSolved } from "@/app/mark-solved";
import type { UnitProgress } from "@/lib/work";

export function SolveButton({ code, progress }: { code: string; progress: UnitProgress }) {
  if (progress.credited.has(code)) return <span className="badge ok">✓ Solved</span>;
  const checked = progress.marked.has(code);
  return (
    <form action={markSolved.bind(null, code, !checked)}>
      <button className={`btn sm solve ${checked ? "green" : "out"}`} aria-pressed={checked}
        title={checked ? "Undo solved mark" : "Mark solved"} aria-label={`${checked ? "Undo solved" : "Mark solved"} · ${code}`}>
        {checked ? "✓ Solved" : "Mark solved"}
      </button>
    </form>
  );
}
