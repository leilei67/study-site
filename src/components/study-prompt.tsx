import { saveStudyDay } from "@/app/study-actions";
import { requireUser } from "@/lib/session";
import { daysToConfirm, type CalendarDay } from "@/lib/study-days";
import type { Title } from "@/lib/study-suggest";
import type { Block } from "@/lib/study-time";
import { studyTitles } from "@/lib/study-titles";
import { StudyCalendar } from "./study-calendar";

export const HOW_TO = "Drag a block to move it, or its top or bottom edge to change the time. Drag on an empty part to add one. Click a block to select it, then press Delete to remove it, or ⌘C and ⌘V to copy it, for example to the other side of a break. Click its title to change what it was. ⌘Z undoes.";

/** The question about one day, with its calendar. */
export function StudyQuestion({ day: { day, blocks }, titles, more = 0, save }: { day: Pick<CalendarDay, "day" | "blocks">; titles: Title[]; more?: number; save: (blocks: Block[]) => Promise<string> }) {
  return (
    <section className="card soft">
      <h2 style={{ marginTop: 0 }}>🕰️ When did you study?</h2>
      <p>This is my guess. {HOW_TO} Each hour earns 1♥.</p>
      <StudyCalendar key={day} day={day} guess={blocks} titles={titles} save={save} />
      {more > 0 && <p className="small muted">{more === 1 ? "One more day" : `${more} more days`} to check after this.</p>}
    </section>
  );
}

/** Asks about the latest day before today that I have not confirmed, on every page until I save it. */
export async function StudyPrompt() {
  const { id } = await requireUser(), [day, ...rest] = await daysToConfirm(id);
  return day ? <StudyQuestion day={day} titles={await studyTitles(id)} more={rest.length} save={saveStudyDay.bind(null, day.day, day.seen)} /> : null;
}
