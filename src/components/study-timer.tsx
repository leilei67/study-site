"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { dayOf, EVERY, STUDY_PAGE } from "@/lib/study-time";

const EVENTS = ["pointermove", "pointerdown", "keydown", "scroll"], OPTIONS = { capture: true, passive: true };
const PAUSE = EVERY * 60_000, KEY = "study-time"; // when any tab last told the site, and the path it was on, or no path after I left
const JUST_NOW = 60_000; // A page that goes away this soon after I did something was left. Later, it was the screen that went to sleep.
const SETTLE = 1000; // Changing tabs shows one page and hides another, in either order. The page that I am on now waits, to have the last word.

/**
 * Tells the site when I am studying and when I leave, for the guess in lib/study-time.ts. On a study page it sends one
 * small request when I open it, one when I do something and the last was EVERY minutes ago, and one when I close it or
 * go to another tab. Without me it does nothing.
 */
export function StudyTimer() {
  const path = usePathname(), router = useRouter(), day = useRef("");
  useEffect(() => {
    const studying = STUDY_PAGE.test(path), file = path.startsWith("/files/"); // the browser's viewer keeps what I do in a file to itself
    let acted = 0, next = 0, settle = 0; // when I last did something here since it came on the screen, and when to look at KEY again
    function tell(left: boolean) {
      localStorage.setItem(KEY, `${Date.now()} ${left ? "" : path}`);
      navigator.sendBeacon(`/api/study-time${left ? "?left" : ""}`, path);
    }
    function active() {
      const now = acted = Date.now();
      if (now < next) return;
      const today = dayOf(new Date(now)), [at, on] = (localStorage.getItem(KEY) ?? "").split(" "), since = now - Number(at);
      if (day.current && day.current !== today) router.refresh(); // a tab left open overnight: ask about yesterday
      day.current = today;
      const told = on === path && since >= 0 && since < PAUSE;
      next = (told ? Number(at) : now) + PAUSE;
      if (studying && !told) tell(false);
    }
    function turned() {
      clearTimeout(settle);
      if (document.visibilityState === "visible") settle = window.setTimeout(() => { next = 0; active(); }, SETTLE);
      else {
        if (studying && acted && (file || Date.now() - acted < JUST_NOW)) tell(true);
        acted = 0;
      }
    }
    if (document.visibilityState === "visible") active();
    EVENTS.forEach((e) => window.addEventListener(e, active, OPTIONS));
    document.addEventListener("visibilitychange", turned);
    return () => {
      clearTimeout(settle);
      EVENTS.forEach((e) => window.removeEventListener(e, active, OPTIONS));
      document.removeEventListener("visibilitychange", turned);
    };
  }, [path, router]);
  return null;
}
