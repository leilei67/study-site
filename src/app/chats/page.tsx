import type { Metadata } from "next";
import Link from "next/link";
import { AiChatRow } from "@/components/ai-chats";
import { VerdictBadge } from "@/components/chat";
import { fmtDate, LatexText } from "@/components/ui";
import { FileForm, Working } from "@/components/forms";
import { listAiChats, NOT_ABOUT, places, syncBriefly, type AiChat } from "@/lib/ai-chats";
import { allQuestions, chatIndex, searchQuestions, type ChatInfo, type KnownQuestion } from "@/lib/chats";
import { addLink, hideChat, importChats, lookAgain } from "./ai-actions";
import { LinkForm } from "./ai-client";

const OPEN: Record<string, string> = { "Problem units": "Open the unit", "Problem sheets": "Find the sheet in Files", PPQs: "Open the paper" };

function Questions({ rows, index }: { rows: KnownQuestion[]; index: Map<string, ChatInfo> }) {
  if (!rows.length) return null;
  return (
    <table className="t">
      <thead><tr><th>Question</th><th>Result</th><th>Last message</th></tr></thead>
      <tbody>{rows.map((q) => {
        const chat = index.get(q.key);
        return (
          <tr key={q.key}>
            <td><Link href={`${q.href}#chat`}><b>{q.title}</b></Link> <span className="muted small">{q.where}{q.topic && ` · ${q.topic}`}</span>
              <LatexText text={q.statement} className="clip small" /></td>
            <td>{chat?.job === "running" ? <span className="muted small">replying…</span> : <VerdictBadge v={chat?.verdict} />}</td>
            <td className="small">{chat ? <>{fmtDate(chat.updatedAt)}<br />{chat.count} messages</> : <span className="muted">Not sent yet</span>}</td>
          </tr>
        );
      })}</tbody>
    </table>
  );
}

export const metadata: Metadata = { title: "Chats" };

export default async function ChatsPage({ searchParams }: PageProps<"/chats">) {
  const params = await searchParams, query = String(params.q ?? "").trim().slice(0, 4000), picked = String(params.paper ?? "");
  const ready = await syncBriefly();
  const all = allQuestions(), papers = places();
  const [index, ai, hits] = await Promise.all([chatIndex(), listAiChats(), query ? listAiChats({ query }) : []]);
  const sent = all.filter((q) => index.has(q.key)).sort((a, b) => +index.get(b.key)!.updatedAt - +index.get(a.key)!.updatedAt);
  const known = new Set(papers.map((p) => p.key));
  const groups = papers.map((p) => {
    const mine = sent.filter((q) => q.parent === p.href), others = ai.filter((c) => c.paper === p.key);
    return { ...p, mine, others, last: Math.max(0, ...others.map((c) => +c.at), ...mine.map((q) => +index.get(q.key)!.updatedAt)) };
  }).filter((g) => (picked ? g.key === picked : g.mine.length + g.others.length)).sort((a, b) => b.last - a.last);
  const loose = ai.filter((c) => !known.has(c.paper) && c.paper !== NOT_ABOUT), hidden = ai.filter((c) => c.paper === NOT_ABOUT);
  const hide = (c: AiChat) => <form action={hideChat.bind(null, c.id)}><button className="btn sm out" title="Not about a unit, sheet or paper">Hide</button></form>;
  const found = query ? searchQuestions(all, query).map((x) => x.q) : [];
  return (
    <>
      <h1>Chats <small className="badge">unfinished</small></h1>
      <p className="muted">Every chat about a unit, sheet or past paper, here, in ChatGPT and in Claude. Paste a question to see whether you have done it already.</p>
      <form className="stack" role="search">
        <label>Find a question or chat<textarea name="q" rows={2} defaultValue={query} placeholder="A few words, or the whole question" maxLength={4000} /></label>
        <div className="row"><button className="btn">Search</button>{(query || picked) && <Link href="/chats">Show all chats</Link>}</div>
      </form>
      {!ready && <Working>Reading the chats on this computer. The first time takes a little longer.</Working>}

      {query && <>
        {found.length + hits.length === 0 && <p className="card soft">Nothing like this yet, in a unit or in a chat.</p>}
        <Questions rows={found} index={index} />
        {hits.map((c) => <AiChatRow key={c.id} c={c} />)}
      </>}

      {!query && <>
        {!groups.length && <p className="card soft">No chats about a unit, sheet or paper yet. Open a question from <Link href="/books">a problem unit</Link>, or save a chat below.</p>}
        {groups.map((g) => (
          <details key={g.key} className="study-panel" open={!!picked || groups.length < 6}>
            <summary>{g.title} <span className="muted small">{g.course} · {g.mine.length + g.others.length} {g.mine.length + g.others.length === 1 ? "chat" : "chats"}</span></summary>
            <p><Link href={g.href}>{OPEN[g.section]} →</Link></p>
            <Questions rows={g.mine} index={index} />
            {g.others.map((c) => <AiChatRow key={c.id} c={c} />)}
            {picked && <LinkForm action={addLink.bind(null, g.key)} />}
          </details>
        ))}
      </>}

      {!query && !picked && <>
        <details className="study-panel"><summary>Not filed yet <span className="muted small">{loose.length}</span></summary>
          <p className="small muted">Open a chat to file it. Chats are filed by themselves when they name a sheet&apos;s file, contain a unit&apos;s question, or began with a prompt copied from this site.</p>
          <form action={lookAgain}><button className="btn sm">Try to file them again</button></form>
          {loose.map((c) => <AiChatRow key={c.id} c={c}>{hide(c)}</AiChatRow>)}
        </details>
        {hidden.length > 0 && <details className="study-panel"><summary>Hidden <span className="muted small">{hidden.length}</span></summary>{hidden.map((c) => <AiChatRow key={c.id} c={c} />)}</details>}

        <h2 className="sec-title" id="import">Add chats</h2>
        <p className="small muted">Claude Code and ChatGPT app (Work and Codex) chats on this computer appear by themselves. Chats on chatgpt.com and claude.ai do not: save a link, or import your data export to have them all, with their text.</p>
        <details className="study-panel"><summary>Save a link</summary><LinkForm action={addLink.bind(null, "")} /></details>
        <details className="study-panel"><summary>Import a data export</summary>
          <p className="small">ChatGPT: Settings → Data controls → Export data. Claude: Settings → Privacy → Export data. Each sends you a .zip by email. Choose it here; if it is over 80 MB, unzip it and choose conversations.json. Importing again adds only what is new. Nothing leaves this computer.</p>
          <FileForm action={importChats} name="file" accept=".zip,.json" label="Data export" button="Import" />
        </details>
      </>}
    </>
  );
}
