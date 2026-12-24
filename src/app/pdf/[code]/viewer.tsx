"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import "./viewer.css";

/** Shows a handout with PDF.js. Chrome's and Brave's own PDF viewer opens links in the same tab, and a PDF cannot change that. */
export function PdfViewer({ src, title }: { src: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<PDFViewer>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    let destroy: (() => unknown) | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      // pdf_viewer.mjs reads the library from this global.
      (globalThis as { pdfjsLib?: unknown }).pdfjsLib = pdfjs;
      const { EventBus, LinkTarget, PDFLinkService, PDFViewer } = await import("pdfjs-dist/web/pdf_viewer.mjs");
      if (stop.signal.aborted) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const task = pdfjs.getDocument({ url: src });
      destroy = () => task.destroy();
      const pdf = await task.promise;
      if (stop.signal.aborted) return;
      const eventBus = new EventBus();
      const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK });
      // PDF.js's types leave out abortSignal, so the options are not passed as a literal.
      const options = { container: box.current!, eventBus, linkService, abortSignal: stop.signal };
      const v = new PDFViewer(options);
      linkService.setViewer(v);
      eventBus.on("pagesinit", () => { v.currentScaleValue = "auto"; });
      v.setDocument(pdf);
      linkService.setDocument(pdf);
      viewer.current = v;
    })().catch((e) => {
      if (stop.signal.aborted) return;
      console.error(e);
      setError(true);
    });
    return () => { stop.abort(); viewer.current = null; destroy?.(); };
  }, [src]);

  return (
    <div className="handout">
      <div className="handout-bar">
        <b>{title}</b>
        <button className="btn sm out" onClick={() => viewer.current?.decreaseScale()} aria-label="Zoom out">−</button>
        <button className="btn sm out" onClick={() => viewer.current?.increaseScale()} aria-label="Zoom in">+</button>
        <a className="btn sm out" href={src} target="_blank" title="The plain PDF, for printing or saving">Print or save</a>
      </div>
      {error && <p className="handout-error">The handout did not load here. <a href={src}>Open the plain PDF</a>.</p>}
      <div className="handout-pages" ref={box} tabIndex={0}><div className="pdfViewer" /></div>
    </div>
  );
}
