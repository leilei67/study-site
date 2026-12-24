"use client";
import { useState } from "react";
import { handoutPrompt, type Folders, type HandoutJob } from "@/lib/handout-prompt";
import { CopyPrompt } from "./forms";

/** Choose a sheet and copy the prompt that turns it into a problem unit. */
export function NewHandout({ folders, jobs }: { folders: Folders; jobs: HandoutJob[] }) {
  const [key, setKey] = useState("");
  return (
    <>
      <label className="pick-sheet">Sheet
        <select value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">Another sheet, which I will attach</option>
          {[...new Set(jobs.map((j) => j.course))].map((course) => (
            <optgroup key={course} label={course}>{jobs.filter((j) => j.course === course).map((j) => <option key={j.key} value={j.key}>{course}, {j.title}</option>)}</optgroup>
          ))}
        </select>
      </label>
      <CopyPrompt key={key} label="Copy handout prompt" text={handoutPrompt(folders, jobs.find((j) => j.key === key))}
        hint="Paste it into a new chat in your project. The finished handout appears under Problem units."
        done={`Copied. Paste it into a new chat in your project${key ? "" : " and attach the sheet"}.`} />
    </>
  );
}
