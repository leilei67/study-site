import type { Metadata } from "next";
import { getProfile } from "@/lib/learner/store";
import { progressFor } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { Suits } from "../suits";
import { ProfileTabs } from "../tabs";

export const metadata: Metadata = { title: "Points" };

/** Where my points came from, suit by suit. The level bars link here. */
export default async function Points() {
  const user = await requireUser(), [me, { byUnit, papers, upsolved, blitzed, otherHours, stats }] = await Promise.all([getProfile(), progressFor(user)]);
  return (
    <div className="cf">
      <ProfileTabs name={me.name || user.name} at="/profile/points" />
      <div className="cf-boxes"><Suits stats={stats} units={[...byUnit.values()]} papers={papers} upsolved={upsolved} blitzed={blitzed} otherHours={otherHours} /></div>
    </div>
  );
}
