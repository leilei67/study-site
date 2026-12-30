"use client";
import { useState, type ReactNode } from "react";

export function Views({children}: {children: ReactNode[]}) {
  const [view,setView] = useState(0);
  return <>
    <nav className="ai-views" aria-label="Dashboard sections">
      {["Practice","Patterns","Follow-ups","Archive"].map((label,i) =>
        <button key={label} aria-pressed={view===i} aria-controls={"view-"+i} onClick={()=>setView(i)}>{label}</button>)}
    </nav>
    {children.map((body,i)=><div id={"view-"+i} key={i} hidden={i!==view}>{body}</div>)}
  </>;
}
