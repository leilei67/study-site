"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Grouped like OTIS-WEB's sidebar. The last entry lists the other paths that belong to a page.
const GROUPS: [string, [icon: string, label: string, href: string, also?: string[]][]][] = [
  ["Home", [["🏠", "Dashboard", "/"], ["👤", "Profile", "/profile"], ["🗓️", "Study calendar", "/calendar"], ["⚙️", "Settings", "/settings"]]],
  ["Units", [
    ["📚", "Problem units", "/books", ["/unit"]],
    ["📥", "Get sheets", "/get"],
    ["🗼", "Find a problem", "/arch"],
    ["📖", "Module wiki", "/wiki"],
    ["💻", "Coding", "/coding"],
    ["🗂️", "Past unit work", "/past", ["/pset"]],
    ["📝", "New handout", "/new-handout"],
  ]],
  ["Library", [["🎯", "Past papers", "/papers"], ["📁", "Files", "/files"]]],
  ["Review", [["💬", "Chats", "/chats"], ["🧠", "What AI knows", "/learner"], ["🃏", "Download Anki deck", "/anki/all"]]],
];
const UNFINISHED = ["/coding", "/chats", "/learner", "/anki/all"]; // only here once "View unfinished parts" is on in the settings

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function Sidebar({ unfinished }: { unfinished: boolean }) {
  const path = usePathname();
  const groups = GROUPS.map(([group, links]) => [group, links.filter(([, , href]) => unfinished || !UNFINISHED.includes(href))] as const).filter(([, links]) => links.length);
  return (
    <nav className="side" id="side" aria-label="Site">
      {groups.map(([group, links]) => (
        <div key={group}>
          <div className="sec">{group}</div>
          {links.map(([icon, label, href, also = []]) => {
            const text = <><span aria-hidden>{icon}</span><div>{label}{UNFINISHED.includes(href) && <small>unfinished</small>}</div></>;
            if (href.startsWith("/anki")) return <a key={href} href={href} download>{text}</a>;
            return <Link key={href} href={href} aria-current={[href, ...also].some((base) => under(path, base)) ? "page" : undefined}>{text}</Link>;
          })}
        </div>
      ))}
    </nav>
  );
}
