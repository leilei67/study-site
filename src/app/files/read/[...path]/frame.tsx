"use client";

/** It takes the keys as soon as it is there, so that scrolling, ⌘F and ⌘P are for the file. */
export function FileFrame({ src, title }: { src: string; title: string }) {
  return <iframe src={src} title={title} onLoad={(e) => e.currentTarget.focus()} style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, zIndex: 100, background: "#fff" }} />;
}
