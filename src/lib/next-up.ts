import type { UnitProgress } from "./work";

/** What a unit still needs before it counts as done (lib/work.ts): points, and in a university unit its required problems. */
export function toTarget({ unit, clubs, solved }: UnitProgress) {
  return {
    points: Math.max(0, unit.target[0] - clubs),
    required: unit.mode === "uni" ? unit.problems.filter((p) => p.required && !solved.has(p.code)).length : 0,
  };
}
