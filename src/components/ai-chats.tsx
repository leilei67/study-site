import Link from "next/link";
import { addLink } from "@/app/chats/ai-actions";
import { AskElsewhere, LinkForm } from "@/app/chats/ai-client";
import { fmtDate } from "@/components/ui";
import { listAiChats, NOT_ABOUT, type AiChat, type Place } from "@/lib/ai-chats";
import { SOURCE_LABEL } from "@/lib/ai-log";
import { unitKey } from "@/lib/context";

const TONE: Record<string, string> = { chatgpt: "ok", "chatgpt-app": "ok", claude: "warn", "claude-code": "warn" };
export const SourceBadge = ({ s }: { s: AiChat["source"] }) => <span className={`badge ${TONE[s]}`}>{SOURCE_LABEL[s]}</span>;

export function AiChatRow({ c, children }: { c: AiChat; children?: React.ReactNode }) {
  return (
    <div className="row spread memory">
      <span><SourceBadge s={c.source} /> <Link href={`/chats/ai/${c.id}`}>{c.title}</Link> {c.url && <a className="small" href={c.url} target="_blank" rel="noreferrer">open there ↗</a>}</span>
      <span className="row small muted">{fmtDate(c.at)}{children}</span>
    </div>
  );
}

export function PaperSelect({ places, value }: { places: Place[]; value: string }) {
  const groups = [...new Set(places.map((p) => `${p.course} · ${p.section}`))].sort();
  return (
    <select name="paper" defaultValue={value} aria-label="Unit, sheet or paper">
      <option value="">Not filed</option>
      <option value={NOT_ABOUT}>Not about any of these (hide)</option>
      {groups.map((g) => <optgroup key={g} label={g}>{places.filter((p) => `${p.course} · ${p.section}` === g).map((p) => <option key={p.key} value={p.key}>{p.title}</option>)}</optgroup>)}
    </select>
  );
}

/** The chats held elsewhere about a unit, and a form to save one. */
async function SavedChats({ paper }: { paper: string }) {
  const chats = await listAiChats({ paper });
  return (
    <>
      {chats.map((c) => <AiChatRow key={c.id} c={c} />)}
      <details className="study-panel"><summary>Save a chat here</summary><LinkForm action={addLink.bind(null, paper)} /></details>
    </>
  );
}

export function UnitAiChats({ code }: { code: string }) {
  return (
    <>
      <h2 className="sec-title" id="ai">Ask ChatGPT or Claude</h2>
      <p className="small muted">For one question, use the same buttons on its page: that is much shorter.</p>
      <AskElsewhere id={code} />
      <SavedChats paper={unitKey(code)} />
    </>
  );
}
