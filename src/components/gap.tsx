import { toTarget } from "@/lib/next-up";
import type { UnitProgress } from "@/lib/work";

/** "2♠ and 1 important problem to the target" */
export function GapText({ progress }: { progress: UnitProgress }) {
  const { points, required } = toTarget(progress);
  const needs = [
    points && `${points}${progress.unit.mode === "uni" ? "♠" : "♣"}`,
    required && `${required} important problem${required === 1 ? "" : "s"}`,
  ].filter(Boolean);
  return <>{needs.join(" and ")} to the target</>;
}
