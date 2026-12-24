import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { StarButton } from "@/components/star-button";
import { findProblem } from "@/lib/content";
import { getDb, schema } from "@/lib/db";
import { getProfile } from "@/lib/learner/store";
import { progressFor } from "@/lib/progress";
import { Rich } from "@/lib/rich";
import { requireUser } from "@/lib/session";
import { Box } from "../suits";
import { ProfileTabs } from "../tabs";

export const metadata: Metadata = { title: "Favourite problems" };

/** The problems I starred, newest first, each with its statement. */
export default async function FavouriteProblems() {
  const user = await requireUser(), db = await getDb(), { favourites } = schema;
  const [me, { byUnit }, rows] = await Promise.all([getProfile(), progressFor(user),
    db.select().from(favourites).where(eq(favourites.userId, user.id)).orderBy(desc(favourites.at))]);
  const starred = rows.flatMap(({ problem }) => findProblem(problem) ?? []); // a problem that has left its unit is skipped
  return (
    <div className="cf">
      <ProfileTabs name={me.name || user.name} at="/profile/problems" />
      {starred.map(({ unit, problem: p }) => (
        <Box key={p.code} className="favourite" title={<Link href={`/arch/${p.code}`}>{p.code} - {p.title}</Link>} aside={<StarButton code={p.code} on />}>
          <Rich book={unit.book} html={p.statement} className="statement" />
          <p className="notice">{unit.book} · {p.source} · D{p.D}{byUnit.get(unit.code)?.solved.has(p.code) && <> · <b className="online">✓ Solved</b></>}</p>
        </Box>
      ))}
      {!starred.length && <p className="notice">No favourites yet. Open a problem and choose ☆ Favourite.</p>}
    </div>
  );
}
