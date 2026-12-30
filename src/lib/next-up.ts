import type { UnitProgress } from "./work";

export type Startable = { code: string; status: UnitProgress["status"]; problems: { code: string; title: string; required: boolean; solved: boolean }[] };
/** The problem to do next: in a unit I have started if there is one, and an important problem before the others. Null when all are solved. */
export function nextProblem<T extends Startable>(units: T[]): { unit: T; problem: T["problems"][number] } | null {
  const left = units.filter((u) => u.problems.some((p) => !p.solved));
  const unit = left.find((u) => u.status === "started") ?? left.find((u) => u.status === "new") ?? left[0];
  if (!unit) return null;
  const open = unit.problems.filter((p) => !p.solved);
  return { unit, problem: open.find((p) => p.required) ?? open[0] };
}

/** What a unit still needs before it counts as done (lib/work.ts): points, and in a university unit its required problems. */
export function toTarget({ unit, clubs, solved }: UnitProgress) {
  return {
    points: Math.max(0, unit.target[0] - clubs),
    required: unit.mode === "uni" ? unit.problems.filter((p) => p.required && !solved.has(p.code)).length : 0,
  };
}
