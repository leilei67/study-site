import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { chooseTracking } from "@/app/study-actions";
import { ThemePicker } from "@/components/theme";
import { UnfinishedPicker } from "@/components/unfinished";
import { Updates } from "@/components/updates";
import { ViewPicker } from "@/components/view";
import { requireUser } from "@/lib/session";
import { tracksStudy } from "@/lib/study-days";

export const metadata: Metadata = { title: "Settings" };

const TRACKING = [
  ["on", "On", "Notices when you study, and asks you to check it the next day"],
  ["off", "Off", "Notices nothing and asks nothing. Hours you saved stay"],
];

export default async function Settings() {
  const tracking = (await tracksStudy((await requireUser()).id)) ? "on" : "off";
  return (
    <>
      <h1>Settings</h1>
      <h2>View</h2>
      <ViewPicker />
      <h2>Theme</h2>
      <ThemePicker />
      <h2>Study time tracking</h2>
      <form action={chooseTracking} className="themes" role="group" aria-label="Study time tracking">
        {TRACKING.map(([value, label, about]) => (
          <button key={value} name="tracking" value={value} aria-pressed={tracking === value}>
            <span><b>{label}</b><br /><span className="small muted">{about}</span></span>
          </button>
        ))}
      </form>
      <p className="small"><Link href="/study-demo">Try the calendar with a made-up day</Link></p>
      <h2>View unfinished parts</h2>
      <UnfinishedPicker />
      <Suspense><Updates /></Suspense>
    </>
  );
}
