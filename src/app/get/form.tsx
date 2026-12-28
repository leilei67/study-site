"use client";
import { useActionState } from "react";
import { getSheets } from "./actions";

/** One button that adds or updates sheets, gets the past papers, or only signs the app in. */
export function GetButton({ codes = [], papers = false, pass, next, label, busy, name, small = false }: {
  codes?: string[]; papers?: boolean; pass?: string; next?: "unit" | "list" | "papers"; label: string; busy: string; name?: string; small?: boolean;
}) {
  const [wrong, run, pending] = useActionState(getSheets, null);
  return (
    <form action={run}>
      {codes.map((code) => <input key={code} type="hidden" name="code" value={code} />)}
      {papers && <input type="hidden" name="papers" value="all" />}
      {pass && <input type="hidden" name="pass" value={pass} />}
      {next && <input type="hidden" name="next" value={next} />}
      <button className={`btn nowrap ${small ? "sm" : ""}`} disabled={pending} aria-label={name}>{pending ? busy : label}</button>
      {wrong && <p className="flash err small" role="alert">{wrong}</p>}
    </form>
  );
}
