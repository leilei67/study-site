import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperSelect, SourceBadge } from "@/components/ai-chats";
import { fmtDate, LatexText } from "@/components/ui";
import { Delete } from "@/components/forms";
import { getAiChat, places } from "@/lib/ai-chats";
import { WINDOWS } from "@/lib/platform";
import { fileUnder, forgetChat } from "../../ai-actions";

export default async function AiChatPage({ params }: PageProps<"/chats/ai/[id]">) {
  const found = await getAiChat(Number((await params).id)), all = places();
  if (!found) notFound();
  const { chat, messages, resume } = found, place = all.find((p) => p.key === chat.paper);
  return (
    <>
      <div className="crumbs"><Link href="/chats">Chats</Link>{place && <> › <Link href={place.href}>{place.title} ({place.course})</Link></>}</div>
      <h1>{chat.title}</h1>
      <p><SourceBadge s={chat.source} /> <span className="muted small">{fmtDate(chat.at)}</span> {chat.url && <a href={chat.url} target="_blank" rel="noreferrer">Continue there ↗</a>}</p>
      <form action={fileUnder.bind(null, chat.id)} className="row"><PaperSelect key={chat.paper} places={all} value={chat.paper} /><button className="btn sm">File</button></form>
      {resume && <details className="study-panel"><summary>Continue it in {WINDOWS ? "PowerShell" : "Terminal"}</summary><pre className="code">{resume}</pre></details>}
      {messages.length === 0 && <p className="card soft">Only the link is saved. Import your data export on the <Link href="/chats#import">chats page</Link> to read this chat here.</p>}
      <div className="chat">{messages.map((m, i) => <div key={i} className={`msg ${m.role}`}><LatexText text={m.text} /></div>)}</div>
      {!resume && chat.source !== "chatgpt-app" && <Delete action={forgetChat.bind(null, chat.id)} what="this saved copy (the chat itself stays on its own site)" />}
    </>
  );
}
