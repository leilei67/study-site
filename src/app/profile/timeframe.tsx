"use client";
import { useState, type ReactNode } from "react";

/** One graph at a time, with a slider above it that stops at each timeframe. */
export function Timeframe({ graphs, start }: { graphs: { weeks: number; title: string; graph: ReactNode }[]; start: number }) {
  const [at, setAt] = useState(() => graphs.findIndex((g) => g.weeks === start)), { weeks, title, graph } = graphs[at];
  const says = `${weeks} week${weeks === 1 ? "" : "s"}`;
  return (
    <>
      <div className="row spread">
        <h3>{title}</h3>
        <label className="timeframe">
          <input type="range" min={0} max={graphs.length - 1} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Timeframe" aria-valuetext={says} />
          <span aria-hidden>{says}</span>
        </label>
      </div>
      {graph}
    </>
  );
}
