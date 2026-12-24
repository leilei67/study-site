"use client";
import { useRef } from "react";

export function Reveal({ title, children, onReveal }: {
  title: string; children: React.ReactNode; onReveal: () => Promise<void>;
}) {
  const recorded = useRef(false);
  return (
    <details className="study-panel proof" onToggle={(event) => {
      if (event.currentTarget.open && !recorded.current) {
        recorded.current = true;
        void onReveal();
      }
    }}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
