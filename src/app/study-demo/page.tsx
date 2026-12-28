import type { Metadata } from "next";
import { StudyQuestion } from "@/components/study-prompt";
import { requireUser } from "@/lib/session";
import { dayOf, dayRange, guessBlocks, splitBlocks, totalHours, type Block, type Ping } from "@/lib/study-time";
import { studyTitles } from "@/lib/study-titles";

export const metadata: Metadata = { title: "Study time demo" };

/** Activity every five minutes between two times of the day, in hours. */
const active = (open: number, from: number, to: number, place: string): Ping[] =>
  Array.from({ length: (to - from) * 12 }, (_, i) => [open + (from - 4) * 60 + 5 * i, place]);

async function pretend(blocks: Block[]): Promise<string> {
  "use server";
  return `Demo: this would add ${totalHours(splitBlocks(blocks, () => false))}♥. Nothing was saved.`;
}

/** The question about yesterday with made-up activity, to try the calendar. It saves nothing. */
export default async function StudyDemo() {
  const day = dayOf(new Date(new Date().getTime() - 24 * 60 * 60_000)), [open] = dayRange(day);
  const blocks = guessBlocks([
    ...active(open, 10, 11.5, "A06"),
    ...active(open, 16, 17.25, "Analysis 2020 January Test"),
    ...active(open, 20, 21, "C07"),
  ]);
  return (
    <>
      <h1>Study time demo</h1>
      <p>Yesterday here is made up, and nothing you do on this page is saved.</p>
      <StudyQuestion day={{ day, blocks }} titles={await studyTitles((await requireUser()).id)} save={pretend} />
    </>
  );
}
