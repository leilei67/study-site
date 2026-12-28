"use client";
import { useState } from "react";
import { startUpdate } from "@/app/settings/actions";

const last = (): Promise<{ at: number; error?: string } | null | undefined> =>
  fetch("/api/update", { cache: "no-store" }).then((r) => (r.ok ? r.json() : undefined), () => undefined); // undefined while the app is closed

/** Updates the app, waits until it is back, and shows the page again. */
export function UpdateButton() {
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState<string | null>(null);
  async function update() {
    setBusy(true);
    setWrong(null);
    const before = (await last())?.at, stop = (why: string) => { setWrong(why); setBusy(false); };
    const refused = await startUpdate().catch(() => null);
    if (refused) return stop(refused);
    for (let i = 0; i < 300; i++) {
      await new Promise((done) => setTimeout(done, 2000));
      const now = await last();
      if (now && now.at !== before) return now.error ? stop(now.error) : location.reload();
    }
    stop("This is taking long. The window that study-suite runs in says why.");
  }
  return (
    <div>
      <button className="btn nowrap" disabled={busy} onClick={update}>{busy ? "Updating. Keep this page open…" : "Update"}</button>
      {wrong && <p className="flash err small" role="alert">Not updated. {wrong}</p>}
    </div>
  );
}
