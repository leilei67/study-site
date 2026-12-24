"use client";
import { useEffect, useRef } from "react";
import { showInAnki } from "@/app/chats/actions";

/**
 * Hovering or focusing a link to a result of my notes (noteLink in lib/note-cards.ts) shows its statement; clicking it
 * opens its card in Anki. A link inside the pop-up shows its result there instead, as in Anki. One pop-up for the whole
 * site. Cmd-click still opens the notes, as a plain link.
 */
export function NotePopover() {
  const box = useRef<HTMLDivElement>(null), statement = useRef<HTMLDivElement>(null), problem = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const pop = box.current!, stop = new AbortController(), { signal } = stop;
    const loaded = new Map<string, string>();
    let wanted: HTMLElement | null = null, timer = 0;
    const later = (ms: number, run: () => void) => { clearTimeout(timer); timer = window.setTimeout(run, ms); };
    const linkOf = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>("a.note-ref") : null);
    const inPop = (t: EventTarget | null) => t instanceof Node && pop.contains(t);
    const hide = () => { wanted = null; pop.hidePopover(); };

    async function show(link: HTMLElement, message = "") {
      wanted = link;
      const inside = inPop(link);
      const url = `/notes/${link.dataset.course}/${encodeURIComponent(link.dataset.note!)}`;
      if (!loaded.has(url)) {
        const res = await fetch(url).catch(() => null);
        if (res?.ok) loaded.set(url, await res.text());
      }
      if (wanted !== link || !link.isConnected) return; // the mouse has moved on
      statement.current!.innerHTML = loaded.get(url) ?? "";
      problem.current!.textContent = message || (loaded.has(url) ? "" : "Could not load this result.");
      pop.scrollTop = 0;
      if (inside) return;
      if (!pop.matches(":popover-open")) pop.showPopover();
      const at = link.getClientRects()[0] ?? link.getBoundingClientRect(), below = at.bottom + 6;
      const top = below + pop.offsetHeight <= innerHeight || at.top < pop.offsetHeight + 6 ? below : at.top - pop.offsetHeight - 6;
      pop.style.left = `${scrollX + Math.max(8, Math.min(at.left, document.documentElement.clientWidth - pop.offsetWidth - 8))}px`;
      pop.style.top = `${scrollY + top}px`;
    }

    document.addEventListener("pointerover", (e) => {
      const link = linkOf(e);
      if (inPop(e.target)) clearTimeout(timer);
      else if (link) later(150, () => void (link !== wanted && show(link)));
      else later(250, hide); // time to reach the pop-up
    }, { signal });
    document.addEventListener("focusin", (e) => {
      const link = linkOf(e);
      if (link && !inPop(link) && link.matches(":focus-visible")) later(0, () => void show(link));
    }, { signal });
    document.addEventListener("focusout", (e) => { if (linkOf(e) && !inPop(e.relatedTarget)) later(250, hide); }, { signal });
    document.addEventListener("click", async (e) => {
      const link = linkOf(e);
      if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      clearTimeout(timer);
      if (inPop(link) && !link.closest(".note-more")) return void show(link);
      const error = await showInAnki(link.dataset.course!, link.dataset.note!).catch(() => "The study site did not answer.");
      if (!error) hide();
      else if (inPop(link)) problem.current!.textContent = error;
      else void show(link, error);
    }, { signal });
    pop.addEventListener("toggle", (e) => { if ((e as ToggleEvent).newState === "closed") wanted = null; }, { signal });
    return () => { clearTimeout(timer); stop.abort(); };
  }, []);
  return <div ref={box} popover="auto" className="note-popover"><div ref={statement} /><p ref={problem} role="status" /></div>;
}
