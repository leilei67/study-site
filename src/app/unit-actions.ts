"use server";
import { revalidatePath } from "next/cache";
import { currentMode } from "@/components/study-mode";
import { allUnits, getUnit } from "@/lib/content";
import { requireUser } from "@/lib/session";
import { move, type Movable } from "@/lib/unit-list";
import { saveUnitList, unitList } from "@/lib/unit-store";

/** Moves a unit or a book one place up (-1) or down (1) on the dashboard, among the units shown there now. */
export async function moveUnits(what: Movable, by: -1 | 1) {
  const user = await requireUser(), mode = await currentMode(), list = await unitList(user.id);
  const units = allUnits().filter((u) => (u.mode ?? "nonuni") === mode), shown = units.filter((u) => !list.dropped.includes(u.code));
  await saveUnitList(user.id, { ...list, order: move(units, shown, list.order, what, by) });
  revalidatePath("/");
}

/** Takes a unit off the dashboard or puts it back. Its work, points and pages stay. */
export async function dropUnit(code: string, drop: boolean) {
  if (!getUnit(code)) return;
  const user = await requireUser(), list = await unitList(user.id);
  const others = list.dropped.filter((c) => c !== code);
  await saveUnitList(user.id, { ...list, dropped: drop ? [...others, code] : others });
  revalidatePath("/");
}
