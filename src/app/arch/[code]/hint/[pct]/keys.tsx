"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Esc goes back to the problem, as on OTIS-WEB. The arrows move between hints that are already open, so a stray key never spoils one. */
export function HintKeys({ back, prev, next }: { back: string; prev?: string; next?: string }) {
  const router = useRouter();
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || document.querySelector(":popover-open")) return;
      const to = e.key === "Escape" ? back : e.key === "ArrowLeft" ? prev : e.key === "ArrowRight" ? next : undefined;
      if (to) router.push(to);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [router, back, prev, next]);
  return null;
}
