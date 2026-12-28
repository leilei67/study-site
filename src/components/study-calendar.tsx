"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { titleOf, type Title } from "@/lib/study-suggest";
import { dayRange, fit, quarterEnd, splitBlocks, STEP, totalHours, type Block } from "@/lib/study-time";
import { TitleEditor } from "./study-title";
import "./study-calendar.css";

const HOUR = 72; // px
const px = (minutes: number) => (minutes * HOUR) / 60;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;
const time = (minute: number) => new Date(minute * 60_000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const command = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) => (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey;

type Part = "move" | "title" | "from" | "to" | "new";
type Drag = { i: number; part: Part; at: number; was: Block; before: Block[]; moved: boolean };

let changes: string[] = []; // the calendar of each change ⌘Z can take back, latest last, because a page can show two calendars
const changed = (id: string) => { changes.push(id); };
const undone = () => { changes.pop(); };
const forget = (id: string) => { changes = changes.filter((c) => c !== id); };
let touched = ""; // the calendar I used or pointed at last, which is the one ⌘V is for
type Copy = { at: number; length: number; places: Block["places"] }; // `at` is in minutes after its day began, so that it can go to another day
let copied: Copy | null = null;
const copy = (block: Copy) => { copied = block; };

const everyMinute = (tick: () => void) => { const timer = setInterval(tick, 60_000); return () => clearInterval(timer); };
const soFar = () => quarterEnd(Date.now() / 60_000);

/**
 * One day of study as blocks on a calendar. Dragging a block moves it, dragging an edge changes that time, and dragging on
 * an empty part adds one. A click on its title changes what it was. A click elsewhere selects it, which here is having the
 * focus: Delete removes it and ⌘C copies it. ⌘V pastes, and ⌘Z takes back the last change; Ctrl works as well as ⌘.
 * Today ends now, and grows while the page is open. `save` returns what to say afterwards.
 */
export function StudyCalendar({ day, guess, titles, save }: {
  day: string; guess: Block[]; titles: Title[]; save: (blocks: Block[]) => Promise<string>;
}) {
  const [open, end] = dayRange(day), close = Math.min(end, useSyncExternalStore(everyMinute, soFar, soFar));
  const [steps, setSteps] = useState([guess]), blocks = steps[steps.length - 1]; // every version so far; the last one is shown
  const [editing, setEditing] = useState(-1), [said, setSaid] = useState(""), [saving, start] = useTransition(), id = useId();
  const scroller = useRef<HTMLDivElement>(null), column = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null);
  const mouse = useRef<number | null>(null), pick = useRef(-1); // the height of the mouse when it is over the day; the block to select next
  const hours = totalHours(splitBlocks(blocks, () => false));

  const [top] = useState(() => px((guess.length ? Math.min(...guess.map((b) => b.from)) : open + 6 * 60) - 60 - open)); // an hour before the first block

  useEffect(() => { scroller.current!.scrollTop = top; }, [top]);

  useEffect(() => {
    if (pick.current < 0) return;
    column.current!.querySelector<HTMLElement>(`[data-block="${pick.current}"]`)?.focus();
    pick.current = -1;
  }, [steps, editing]);

  useEffect(() => () => forget(id), [id]);

  const edit = (next: Block[]) => { changed(id); setSaid(""); setSteps((all) => [...all, next]); };
  const change = (i: number, to: Partial<Block>) => edit(blocks.map((b, j) => (j === i ? { ...b, ...to } : b)));
  const gap = (a: { from: number; to: number }, b: Block) => Math.max(b.from - a.to, a.from - b.to);
  /** The other blocks, nearest first. */
  const nearest = (to: { from: number; to: number }) => blocks.filter((b) => b !== to).sort((a, b) => gap(to, a) - gap(to, b));
  /** A new block is on whatever I was on closest to it. */
  const added = (from: number): Block => ({ from, to: from + STEP, places: nearest({ from, to: from + STEP })[0]?.places ?? {} });
  const about = (b: Block) => titleOf(b, titles);
  const minuteAt = (e: { clientY: number }) => open + ((e.clientY - column.current!.getBoundingClientRect().top) * 60) / HOUR;

  function down(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement, block = target.closest<HTMLElement>("[data-block]"), at = minuteAt(e);
    if (e.button !== 0 || editing >= 0) return; // while I type a title, a click elsewhere only finishes it
    if (block) {
      const i = Number(block.dataset.block);
      drag.current = { i, part: (target.closest<HTMLElement>("[data-part]")?.dataset.part as Part) ?? "move", at, was: blocks[i], before: blocks, moved: false };
    } else if (e.pointerType !== "touch" && at < close) { // a finger scrolls the day instead
      drag.current = { i: blocks.length, part: "new", at, was: added(clamp(Math.floor(at / STEP) * STEP, open, close - STEP)), before: blocks, moved: false };
    } else return;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    mouse.current = e.clientY;
    touched = id;
    if (!d) return;
    const box = scroller.current!.getBoundingClientRect(); // near the top or bottom, scroll along
    if (e.clientY < box.top + 24) scroller.current!.scrollTop -= 12;
    if (e.clientY > box.bottom - 24) scroller.current!.scrollTop += 12;
    const at = minuteAt(e), by = snap(at - d.at), { from, to } = d.was;
    if (!d.moved && !by) return;
    const shift = clamp(by, open - from, close - to), here = clamp(snap(at), open, close), moved = { from: from + shift, to: to + shift };
    const block: Block = { ...d.was, ...({
      move: moved, title: moved,
      from: { from: clamp(from + by, open, to - STEP) },
      to: { to: clamp(to + by, from + STEP, close) },
      new: { from: Math.min(from, here), to: Math.max(to, here) },
    }[d.part]) };
    const next = [...d.before.slice(0, d.i), block, ...d.before.slice(d.i + 1)], going = d.moved;
    d.moved = true;
    if (!going) changed(id);
    if (d.part === "new" && !going) pick.current = d.i;
    setSaid("");
    setSteps((all) => [...(going ? all.slice(0, -1) : all), next]); // the whole drag is one step to undo
  }

  function up() {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved && d.part === "title") setEditing(d.i);
  }

  /** The keys for the selected block. ↑ and ↓ move it; with Shift they change when it ends. */
  function key(e: React.KeyboardEvent<HTMLElement>, i: number) {
    if (i === editing) return;
    const by = e.key === "ArrowUp" ? -STEP : e.key === "ArrowDown" ? STEP : 0, { from, to, places } = blocks[i];
    if (e.key === "Delete" || e.key === "Backspace") {
      (document.activeElement as HTMLElement).blur(); // or the next block would take its place and be selected
      edit(blocks.filter((_, j) => j !== i));
    } else if (command(e) && e.key.toLowerCase() === "c") copy({ at: from - open, length: to - from, places });
    else if (e.key === "Escape") (document.activeElement as HTMLElement).blur();
    else if (by && e.shiftKey) change(i, { to: clamp(to + by, from + STEP, close) });
    else if (by) { if (from + by >= open && to + by <= close) change(i, { from: from + by, to: to + by }); }
    else return;
    e.preventDefault();
  }

  /** Pastes where the mouse is, or at the time of the copied block, unless that is still to come. If there is a block already, it goes right after that. */
  function paste({ at, length, places }: Copy) {
    const y = mouse.current, there = fit(blocks, y === null ? open + at : Math.max(open, Math.floor(minuteAt({ clientY: y }) / STEP) * STEP), length, close);
    if (!there) return;
    pick.current = blocks.length;
    edit([...blocks, { ...there, places }]);
  }

  useEffect(() => {
    function keys(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && e.target.closest("textarea, select, input"); // text has its own undo and paste
      if (!command(e) || typing || e.defaultPrevented) return; // prevented: the other calendar took it
      if (e.key.toLowerCase() === "z" && steps.length > 1 && (changes.at(-1) ?? id) === id) {
        undone();
        drag.current = null;
        setSaid("");
        setSteps(steps.slice(0, -1));
      } else if (e.key.toLowerCase() === "v" && copied && touched === id) paste(copied);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  function add() {
    const from = clamp(Math.max(open + 5 * 60, ...blocks.map((b) => b.to)), open, close - STEP);
    pick.current = blocks.length;
    edit([...blocks, { ...added(from), to: Math.min(from + 60, close) }]);
    scroller.current!.scrollTo({ top: px(from - open) - HOUR });
  }

  function retitle(place: string | null) {
    if (column.current!.contains(document.activeElement)) pick.current = editing; // not when I left by clicking something else
    setEditing(-1);
    if (place !== null) change(editing, { places: place ? { [place]: 1 } : {} });
  }

  return (
    <div onPointerDownCapture={() => { touched = id; }} onFocusCapture={() => { touched = id; }}>
      <div className="study-cal" style={{ "--hour": `${HOUR}px` } as React.CSSProperties}>
        <p className="cal-day">{new Date(`${day}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
        <div className="cal-scroll" ref={scroller}>
          <div className="cal-grid">
            <div className="cal-hours" aria-hidden>{Array.from({ length: (end - open) / 60 }, (_, i) => <span key={i}>{time(open + i * 60)}</span>)}</div>
            <div className="cal-column" ref={column} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}
              onPointerLeave={() => { mouse.current = null; }}>
              {close < end && <div className="cal-later" style={{ top: px(close - open) }} />}
              {blocks.map((b, i) => {
                const when = `${time(b.from)}–${time(b.to)}`, title = about(b), label = [when, title].filter(Boolean).join(" · ");
                const places = Object.keys(b.places), unit = places.length === 1 && titles.find((t) => t.place === places[0] && t.course)?.place;
                return (
                  <div key={i} data-block={i} tabIndex={0} role="group" aria-label={label} onKeyDown={(e) => key(e, i)} className={`cal-block${b.to - b.from > 30 ? " tall" : ""}${i === editing ? " editing" : ""}`} title={i === editing ? undefined : label}
                    style={{ top: px(b.from - open), height: px(b.to - b.from) }}>
                    <span className="cal-time">{when}</span>
                    {i === editing ? <TitleEditor title={title} titles={titles} near={nearest(b).flatMap((o) => Object.keys(o.places))} done={retitle} />
                      : <button type="button" className={`cal-title${title ? "" : " none"}`} data-part="title" title="Change the title" onClick={(e) => { if (e.detail === 0) setEditing(i); /* a key; the mouse is handled in up() */ }}>{title || "Add a title"}</button>}
                    {unit && i !== editing && <b className="cal-code" title="Counts towards this unit">{unit}</b>}
                    <i data-part="from" /><i data-part="to" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn green" disabled={saving} onClick={() => start(async () => setSaid(await save(blocks).catch((e: Error) => `Not saved. ${e.message}`)))}>{saving ? "Saving…" : `Save ${hours}♥`}</button>
        <button type="button" className="btn out" onClick={add}>Add a block</button>
        <button type="button" className="btn out" disabled={steps.length < 2} onClick={() => edit(guess)}>Undo all</button>
        <span className="small muted" role="status">{said}</span>
      </div>
    </div>
  );
}
