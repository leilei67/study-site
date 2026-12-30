"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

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
  ["Review", [["🔬", "AI dashboard", "/ai"], ["💬", "Chats", "/chats"], ["🧠", "What AI knows", "/learner"], ["🃏", "Download Anki deck", "/anki/all"]]],
];
const UNFINISHED = ["/coding", "/chats", "/learner", "/anki/all"]; // only here once "View unfinished parts" is on in the settings

/** The links without the unfinished ones, unless those are switched on. */
const shown = (links: [string, string, string, string[]?][], unfinished: boolean) => links.filter(([, , href]) => unfinished || !UNFINISHED.includes(href));
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

const MAIN = [["Units", "/", "/unit", "/books"], ["Find a problem", "/arch"], ["Past papers", "/papers"], ["Chats", "/chats"]];

/** The simple view's menu: four links, and everything else under "More". `children` are the switches. */
export function SimpleNav({ unfinished, children }: { unfinished: boolean; children: ReactNode }) {
  const path = usePathname(), more = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (!more.current?.open || (e instanceof KeyboardEvent ? e.key !== "Escape" : more.current.contains(e.target as Node))) return;
      more.current.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  const main = MAIN.filter(([, href]) => unfinished || !UNFINISHED.includes(href));
  const rest = shown(GROUPS.flatMap(([, links]) => links), unfinished).filter(([, , href]) => !MAIN.some((m) => m.includes(href)));
  return (
    <nav className="simple-nav" aria-label="Site">
      {main.map(([label, ...hrefs]) => <Link key={label} href={hrefs[0]} aria-current={hrefs.some((h) => under(path, h)) ? "page" : undefined}>{label}</Link>)}
      <details ref={more} key={path}>
        <summary>More ▾</summary>
        <div className="simple-more">
          {rest.map(([, label, href]) => (href.startsWith("/anki") ? <a key={href} href={href} download>{label}</a> : <Link key={href} href={href}>{label}</Link>))}
          <hr />
          {children}
        </div>
      </details>
    </nav>
  );
}

export function Sidebar({ unfinished }: { unfinished: boolean }) {
  const path = usePathname();
  const groups = GROUPS.map(([group, links]) => [group, shown(links, unfinished)] as const).filter(([, links]) => links.length);
  return (
    <nav className="side" id="side" aria-label="Site">
      {groups.map(([group, links]) => (
        <div key={group}>
          <div className="sec">{group}</div>
          {links.map(([icon, label, href, also = []]) => {
            const text = <><span aria-hidden>{icon}</span><div>{label}{href === "/ai" && <small>experimental</small>}{UNFINISHED.includes(href) && <small>unfinished</small>}</div></>;
            if (href.startsWith("/anki")) return <a key={href} href={href} download>{text}</a>;
            return <Link key={href} href={href} aria-current={[href, ...also].some((base) => under(path, base)) ? "page" : undefined}>{text}</Link>;
          })}
        </div>
      ))}
    </nav>
  );
}
