"use client";
import { useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { search, type Option } from "@/lib/dropdown-search";

const inView = (option: Element | null | undefined) => { option?.scrollIntoView({ block: "nearest" }); };
const show = (list: HTMLElement | null) => { list?.showPopover(); inView(list?.querySelector(".on")); };

/** A dropdown drawn by the site, because the system's own cannot be searched. As in VS Code, typing narrows it, the arrows move,
 *  Enter or Tab picks and Escape leaves it as it was. `free` keeps whatever is typed and only suggests the options. */
export function Dropdown({ options, label, value, defaultValue = "", onChange, name, free = false, ...rest }: {
  options: Option[]; label: string; value?: string; defaultValue?: string; onChange?: (value: string) => void; name?: string; free?: boolean;
} & Pick<InputHTMLAttributes<HTMLInputElement>, "disabled" | "required" | "maxLength" | "placeholder">) {
  const id = useId(), box = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState(defaultValue), now = value ?? own;
  const [open, setOpen] = useState(false), [typed, setTyped] = useState<string | null>(null), [on, setOn] = useState(0); // `on` is the highlighted option
  const shown = open ? search(options, typed ?? "") : [];

  // The label is selected whenever nothing is typed yet, so the next letter starts a search
  useLayoutEffect(() => { if (!free && typed === null && document.activeElement === box.current) box.current?.select(); }, [free, open, typed]);

  function set(to: string) { setOwn(to); onChange?.(to); }
  function start() { setOpen(true); setOn(free ? -1 : Math.max(0, options.findIndex((o) => o.value === now))); }
  function close() { setOpen(false); setTyped(null); }
  function type(text: string) { setTyped(text); setOpen(true); setOn(free ? -1 : 0); if (free) set(text); }
  function pick(to: string) { set(to); close(); }

  function press(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) start();
      else if (e.key === "ArrowDown") setOn(on + 1 < shown.length ? on + 1 : 0);
      else setOn((on > 0 ? on : shown.length) - 1);
    } else if ((e.key === "Enter" || e.key === "Tab") && shown[on]) {
      if (e.key === "Enter") e.preventDefault();
      pick(shown[on].value);
    } else if (e.key === "Enter" && !free) {
      e.preventDefault(); // or it would send the form
      if (!open) start();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      close();
    }
  }

  return (
    <span className="dropdown">
      {name && <input type="hidden" name={name} value={now} disabled={rest.disabled} />}
      <input {...rest} ref={box} type="text" role="combobox" aria-label={label} aria-expanded={open} aria-controls={id} aria-autocomplete="list"
        aria-activedescendant={shown[on] && `${id}-${on}`} autoComplete="off" spellCheck={false}
        value={typed ?? (free ? now : options.find((o) => o.value === now)?.label ?? "")}
        onChange={(e) => type(e.target.value)} onKeyDown={press} onFocus={(e) => { if (!free) e.target.select(); }} onBlur={close} onClick={() => { if (!open) start(); else if (!free && typed === null) close(); }} />
      {open && (shown.length > 0 || !free) && (
        // Holding on to the focus keeps it open, and a click must not reach a <label> around it, which would open it again
        <span id={id} className="dropdown-list" popover="manual" role="listbox" aria-label={label} ref={show} onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.preventDefault()}>
          {!shown.length && <span className="dropdown-none">No matches</span>}
          {[...new Set(shown.map((o) => o.group))].map((group) => (
            <span key={group ?? ""} role={group && "group"} aria-label={group}>
              {group && <span className="dropdown-group" aria-hidden>{group}</span>}
              {shown.map((o, i) => o.group === group && (
                <span key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === now} className={i === on ? "on" : undefined} ref={i === on ? inView : undefined} onClick={() => pick(o.value)}>
                  {Array.from(o.label, (letter, at) => (o.marks.includes(at) ? <b key={at}>{letter}</b> : letter))}
                </span>
              ))}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
