import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/session";
import { getDb, schema } from "@/lib/db";
import { allUnits, getUnit } from "@/lib/content";
import { buildDeck } from "@/lib/anki";

// /anki/<UNIT> = review deck for that chapter; /anki/all = every chapter.
// Decks: "Problem bank::<book>::Ch 3 Area of Plane Figures".
export async function GET(_req: Request, ctx: RouteContext<"/anki/[unit]">) {
  const user = await getUser();
  const { unit: code } = await ctx.params;
  const units = code === "all" ? allUnits() : [getUnit(code)].filter((u) => u !== null);
  if (!units.length) return new Response("Unknown unit", { status: 404 });
  const db = await getDb();
  const rows = await db.select().from(schema.reviewItems).where(code === "all"
    ? eq(schema.reviewItems.userId, user.id)
    : and(eq(schema.reviewItems.userId, user.id), eq(schema.reviewItems.unit, code)));
  const items = rows.flatMap((r) => {
    const unit = units.find((u) => u.code === r.unit);
    const problem = unit?.problems.find((p) => p.code === r.problem);
    return unit && problem ? [{ unit, problem }] : [];
  });
  if (!items.length) return new Response("Your Anki deck is empty. Open a problem and choose “Add to Anki deck” first.", { status: 404 });
  const body = await buildDeck(user.id, items); // one subdeck per chapter
  const name = code === "all" ? "problem-bank" : `problem-bank-${code}`;
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}.apkg"`, "Cache-Control": "no-store" },
  });
}
