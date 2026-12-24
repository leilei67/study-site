"use client";
import { useRef, useState } from "react";

type Tip = { text: string; x: number; y: number };

/** Shows the `data-tip` of the mark under the pointer, or the one reached with Tab. */
export function Tips({ className, children }: { className: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const show = (target: Element, at?: { clientX: number; clientY: number }) => {
    const mark = target.closest("[data-tip]");
    if (!mark || !box.current) return setTip(null);
    const outer = box.current.getBoundingClientRect(), r = mark.getBoundingClientRect();
    const x = (at?.clientX ?? r.left + r.width / 2) - outer.left, y = (at?.clientY ?? r.top) - outer.top;
    setTip({ text: mark.getAttribute("data-tip")!, x: Math.max(90, Math.min(outer.width - 90, x)), y });
  };
  return (
    <div ref={box} className={`tips ${className}`} onPointerOver={(e) => show(e.target as Element, e)} onPointerLeave={() => setTip(null)}
      onFocus={(e) => show(e.target)} onBlur={() => setTip(null)}>
      {children}
      {tip && <div className="tip" aria-hidden style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}
