import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { UnitList } from "./unit-list";

const { unitLists } = schema;

export async function unitList(userId: number): Promise<UnitList> {
  const [row] = await (await getDb()).select().from(unitLists).where(eq(unitLists.userId, userId));
  return { order: row?.order ?? [], dropped: row?.dropped ?? [] };
}

export async function saveUnitList(userId: number, list: UnitList) {
  await (await getDb()).insert(unitLists).values({ userId, ...list }).onConflictDoUpdate({ target: unitLists.userId, set: list });
}
