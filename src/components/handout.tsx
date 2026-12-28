"use client";
import { useState } from "react";
import { handoutPrompt, type Folders, type HandoutJob } from "@/lib/handout-prompt";
import { Dropdown } from "./dropdown";
import { CopyPrompt } from "./forms";

/** Choose a sheet and copy the prompt that turns it into a problem unit. */
export function NewHandout({ folders, jobs }: { folders: Folders; jobs: HandoutJob[] }) {
  const [key, setKey] = useState("");
  return (
    <>
      <label className="pick-sheet">Sheet
        <Dropdown label="Sheet" value={key} onChange={setKey} options={[{ value: "", label: "Another sheet, which I will attach" },
          ...jobs.map((j) => ({ value: j.key, label: `${j.course}, ${j.title}`, group: j.course }))]} />
      </label>
      <CopyPrompt key={key} label="Copy handout prompt" text={handoutPrompt(folders, jobs.find((j) => j.key === key))}
        hint="Paste it into a new chat in your project. The finished handout appears under Problem units."
        done={`Copied. Paste it into a new chat in your project${key ? "" : " and attach the sheet"}.`} />
    </>
  );
}
