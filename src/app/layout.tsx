import type { Metadata } from "next";
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/noto-serif-tc/latin-500.css";
import "@fontsource/roboto-slab/latin-400.css";
import "@fontsource/roboto-slab/latin-600.css";
import "@fontsource/inconsolata/latin-400.css";
import "@fontsource/pt-sans/latin-400.css";
import "@fontsource/acme/latin-400.css";
import "@fontsource/cuprum/latin-700.css";
import Link from "next/link";
import "./globals.css";
import "./themes.css";
import "./profile/profile.css";
import "./simple.css";
import { FrameTitle } from "@/components/frame-title";
import { NotePopover } from "@/components/note-popover";
import { Sidebar, SimpleNav } from "@/components/sidebar";
import { currentTheme, ModeSwitch } from "@/components/theme";
import { simpleView, ViewSwitch } from "@/components/view";
import { getProfile } from "@/lib/learner/store";
import { pictureUrl } from "@/lib/picture";
import { requireUser } from "@/lib/session";
import { Avatar } from "./profile/avatar";

const SITE_TITLE = process.env.SITE_TITLE || "♣ Study";
export const metadata: Metadata = { title: { default: "Study", template: "%s · Study" }, description: "My problem units and past papers" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [theme, simple, me, picture, user] = await Promise.all([currentTheme(), simpleView(), getProfile(), pictureUrl(), requireUser()]);
  const name = me.name || user.name;
  return (
    <html lang="en" data-theme={theme === "classic" ? undefined : theme} data-view={simple ? "simple" : undefined}>
      <body>
        <div className="wrap">
          {simple ? <SimpleNav><ModeSwitch theme={theme} /><ViewSwitch simple /></SimpleNav> : <>
          <header className="banner"><Link href="/">{SITE_TITLE}</Link></header>
          <div className="userpill">
            <a className="menu" href="#side">☰ Menu</a>
            <ViewSwitch simple={false} />
            <ModeSwitch theme={theme} />
            <span className="me"><Link href="/profile"><Avatar picture={picture} name={name} />{name}</Link></span>
          </div></>}
          <div className="frame">
            <div className="maincard"><FrameTitle /><div className="panel">{children}</div></div>
            {!simple && <Sidebar />}
          </div>
        </div>
        <NotePopover />
      </body>
    </html>
  );
}
