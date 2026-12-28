"use client";
import { useActionState, useEffect, useRef } from "react";
import { getSheets } from "./actions";

/** One button that adds or updates sheets, gets past papers (of one course, or "all"), or only signs the app in. With `auto` it presses itself once, when the page opens. */
export function GetButton({ codes = [], papers, pass, next, label, busy, name, small = false, auto = false }: {
  codes?: string[]; papers?: string; pass?: string; next?: "unit" | "list" | "papers"; label: string; busy: string; name?: string; small?: boolean; auto?: boolean;
}) {
  const [wrong, run, pending] = useActionState(getSheets, null), form = useRef<HTMLFormElement>(null), pressed = useRef(false);
  useEffect(() => {
    if (!auto || pressed.current) return;
    pressed.current = true;
    form.current?.requestSubmit();
  }, [auto]);
  return (
    <form ref={form} action={run}>
      {codes.map((code) => <input key={code} type="hidden" name="code" value={code} />)}
      {papers && <input type="hidden" name="papers" value={papers} />}
      {pass && <input type="hidden" name="pass" value={pass} />}
      {next && <input type="hidden" name="next" value={next} />}
      <button className={`btn nowrap ${small ? "sm" : ""}`} disabled={pending} aria-label={name}>{pending ? busy : label}</button>
      {wrong && <p className="flash err small" role="alert">{wrong}</p>}
    </form>
  );
}
