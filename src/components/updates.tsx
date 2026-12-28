import Link from "next/link";
import { canUpdate, lastUpdate, news } from "@/lib/updates";
import { UpdateButton } from "./update-button";

/** On the dashboard, only when there is a new version. */
export async function UpdateNotice() {
  if (!canUpdate || !(await news(6 * 60))?.length) return null;
  return (
    <div className="card soft row spread">
      <span><b>There is a new version of study-suite.</b> <Link href="/settings#updates">See what is new</Link></span>
      <UpdateButton />
    </div>
  );
}

/** In Settings. */
export async function Updates() {
  if (!canUpdate) return null;
  const found = await news(5), kept = lastUpdate()?.kept;
  return (
    <>
      <h2 id="updates">Updates</h2>
      {!found ? <p>GitHub did not say whether there is a new version. Look again later.</p> : !found.length ? <p>✓ You have the newest version.</p> : (
        <>
          <p>New since your version:</p>
          <ul>{found.map((title, i) => <li key={i}>{title}</li>)}</ul>
          <UpdateButton />
          <p className="small muted">study-suite closes, updates and opens again by itself. Your work, points, papers and settings stay as they are.</p>
        </>
      )}
      {kept && <p className="small">The last update replaced {kept.files.length === 1 ? "a file" : `${kept.files.length} files`} of the app that you had changed ({kept.files.join(", ")}). Your versions are in <code>{kept.in}</code>.</p>}
    </>
  );
}
