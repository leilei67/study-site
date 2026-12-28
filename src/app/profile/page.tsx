import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { ActivityGrid } from "@/components/activity-grid";
import { Meters } from "@/components/statbar";
import { activityFor, dayKey } from "@/lib/activity";
import { getProfile } from "@/lib/learner/store";
import { MY_RANK, rankAt } from "@/lib/levels";
import { paperHref, paperId } from "@/lib/library";
import { fullName } from "@/lib/paper-marking";
import { firstDone, percent } from "@/lib/paper-marks";
import { pictureUrl } from "@/lib/picture";
import { firstSolves, levelHistory, longestStreak, submissions, timeAgo, unsolved } from "@/lib/profile-stats";
import { progressFor, RESULT_LABEL, SOLVED } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { checkedTime } from "@/lib/study-days";
import { unitList } from "@/lib/unit-store";
import { removePicture, savePicture, saveProfile } from "./actions";
import { Avatar } from "./avatar";
import { BooksSolved, PointsGraph, ProblemRatings, tier } from "./charts";
import { PictureForm } from "./picture-form";
import { Box, Ranks } from "./suits";
import { ProfileTabs } from "./tabs";
import { TimeTracking } from "./time-tracking";

export const metadata: Metadata = { title: "Profile" };

const HARDEST = 6; // D1 to D6
const RECENT = 10;
const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }); // 24/12/26

/** My profile: Codeforces' layout, fonts and graphs, with OTIS's levels, suit bars and suit colours. */
export default async function ProfilePage() {
  const user = await requireUser();
  const [{ byUnit, psets, marks, papers: marked, upsolved, studied, stats }, activity, me, picture, { dropped }, spent] = await Promise.all([progressFor(user), activityFor(user.id), getProfile(), pictureUrl(), unitList(user.id), checkedTime(user.id)]);
  const name = me.name || user.name, now = new Date(), { level } = stats;
  const progress = [...byUnit.values()], units = progress.map((p) => p.unit);
  const solves = firstSolves(units, psets, marks), left = unsolved(units, psets, marks), history = levelHistory(units, [...psets, ...studied], marks, [...marked, ...upsolved]);
  const sent = submissions(units, psets, marks);
  const active = progress.filter((p) => p.status === "started" && !dropped.includes(p.unit.code)).map((p) => p.unit.code); // "In progress" on the dashboard
  const gaps = me.gaps.filter((g) => !g.closed).length, days = [...activity.keys()].sort();

  const books = [...new Set(units.map((u) => u.book))].map((title, i) => ({
    title, slot: i % 12, solved: solves.filter((s) => s.book === title).length,
    total: units.filter((u) => u.book === title).reduce((n, u) => n + u.problems.length, 0),
  })).sort((a, b) => b.solved - a.solved);

  const ago = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n + 1); d.setHours(0, 0, 0, 0); return d; };
  const periods = [["all time", "max.", new Date(0)], ["the last year", "for the last year", ago(365)], ["the last month", "for the last month", ago(30)]] as const;
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const since = (day: string) => timeAgo(new Date(`${day}T12:00`), now);

  return (
    <div className="cf">
      <ProfileTabs name={name} at="/profile" />

      <section className="roundbox profile-head">
        <div>
          <p className={`tier t${MY_RANK.tier}`}><b>{MY_RANK.title}</b></p>
          <h1 className={`handle tier t${MY_RANK.tier}`}>{name}</h1>
          {me.about && <p className="notice">{me.about}</p>}
          <ul className="facts">
            <li><span aria-hidden>📈</span><span>Level: <b className={`tier t${tier(level)}`}>{level}</b> <small>(next: <b className={`tier t${tier(level + 1)}`}>{rankAt(level + 1)}, {level + 1}</b>)</small></span></li>
            <li><span aria-hidden>📚</span><span>Active units: {active.length}{active.map((code, i) => <Fragment key={code}>{i ? ", " : " ("}<Link href={`/unit/${code}`}>{code}</Link></Fragment>)}{active.length > 0 && ")"}</span></li>
            <li><span aria-hidden>🎯</span><span>Past papers: <Link href="/papers">{marked.length} marked</Link></span></li>
            <li><span aria-hidden>🧠</span><span>Gaps to close: <Link href="/learner">{gaps}</Link></span></li>
          </ul>
          {days.length > 0 && <>
            <p>Last active: <b className={since(days[days.length - 1]) === "today" ? "online" : undefined}>{since(days[days.length - 1])}</b></p>
            <p>Started: {since(days[0])}</p>
          </>}
        </div>
        <div className="picture">
          <Avatar picture={picture} name={name} />
          <PictureForm save={savePicture} remove={removePicture} has={picture !== null} />
        </div>
        <Meters stats={stats} />
        <details>
          <summary>Edit name and bio</summary>
          <form action={saveProfile} className="stack">
            <label>Name<input type="text" name="name" defaultValue={me.name} maxLength={80} /></label>
            <label>Bio<input type="text" name="about" defaultValue={me.about} maxLength={300} /></label>
            <p className="notice">Claude reads these when it teaches you. <Link href="/learner">See what else it knows</Link>.</p>
            <div><button className="btn">Save</button></div>
          </form>
        </details>
      </section>

      <section className="roundbox" aria-label="Clubs and spades earned"><PointsGraph history={history} solves={solves} papers={marked} upsolved={upsolved} /></section>

      <section className="roundbox" aria-label="Activity">
        <ActivityGrid counts={activity} />
        <dl className="periods">
          {periods.map(([label, , from]) => <div key={label}><dt>solved for {label}</dt><dd>{count(solves.filter((s) => s.at >= from).length, "problem")}</dd></div>)}
          {periods.map(([label, when, from]) => <div key={label}><dt>in a row {when}</dt><dd>{count(longestStreak(days, dayKey(from)), "day")}</dd></div>)}
        </dl>
      </section>

      <TimeTracking papers={firstDone([...marked, ...upsolved])} spent={spent} now={now} />

      <section className="roundbox">
        <h2>Problem Ratings</h2>
        <ProblemRatings counts={Array.from({ length: HARDEST }, (_, i) => solves.filter((s) => s.D === i + 1).length)} />
        <p className="notice">D1 is one standard step; D6 is the hardest. Choose a bar to see its problems.</p>
      </section>

      <section className="roundbox"><h2>Books Solved</h2><BooksSolved books={books} /></section>

      <section className="roundbox">
        <h2>Unsolved Problems</h2>
        <p>Count : {left.length}</p>
        {left.length > 0 && <p className="unsolved">{left.map((p) => <Link key={p.code} href={`/arch/${p.code}`} title={p.title}>{p.code}</Link>)}</p>}
      </section>

      <Box title="Recent submissions" aside={<Link href="/past">View all →</Link>}>
        {sent.length ? <div className="scroll"><table className="cf-table">
          <thead><tr><th>When</th><th>Problem</th><th>Book</th><th>Verdict</th></tr></thead>
          <tbody>{sent.slice(0, RECENT).map((s) => (
            <tr key={`${s.pset}-${s.code}`}>
              <td className="nowrap">{s.pset ? <Link href={`/pset/${s.pset}`}>{shortDate(s.at)}</Link> : shortDate(s.at)}</td>
              <td className="left"><Link href={`/arch/${s.code}`}>{s.code} - {s.title}</Link></td>
              <td>{s.book}</td>
              <td className={s.result === "marked" || SOLVED.has(s.result) ? "accepted" : "rejected"}>{RESULT_LABEL[s.result] ?? "Marked solved"}</td>
            </tr>
          ))}</tbody>
        </table></div> : <p className="notice">Nothing yet. Mark a problem solved, or choose “Record work” on a unit.</p>}
      </Box>

      <div className="cf-boxes">
        <Ranks level={level} history={history} />
        <Box title="Past papers" aside={<Link href="/papers">View all →</Link>}>
          {marked.length ? <table className="cf-table">
            <thead><tr><th>When</th><th>Paper</th><th>Mark</th><th>%</th></tr></thead>
            <tbody>{[...marked].sort((a, b) => +b.at - +a.at).slice(0, RECENT).map((paper) => (
              <tr key={paperId(paper)}><td className="nowrap">{shortDate(paper.at)}</td><td className="left"><Link href={paperHref(paper)}>{paper.course} {fullName(paper.title)}</Link></td><td>{paper.mark.score}/{paper.mark.total}</td><td><b>{percent(paper.mark)}</b></td></tr>
            ))}</tbody>
          </table> : <p className="notice">No marks yet.</p>}
        </Box>
      </div>
    </div>
  );
}
