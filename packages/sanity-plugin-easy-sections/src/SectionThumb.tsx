// A generated section's rendered preview at desktop width (1440 px), scaled to the box's width and cut to `height`;
// loaded when the box scrolls into view. The home cards, the reference-section picker and its chips use it.

import { useEffect, useMemo, useRef, useState } from "react";

import { useSection } from "./data";
import { previewDocument } from "./preview";

const WIDTH = 1440;

export function SectionThumb({ id, apiVersion, theme = "light", height }: { id: string; apiVersion: string; theme?: string; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [w, setW] = useState(360);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: "300px" });
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);
  const doc = useSection(apiVersion, seen ? id : null);
  const srcDoc = useMemo(() => (doc ? previewDocument(doc, theme as "light" | "dark") : null), [doc, theme]);
  const scale = w / WIDTH;
  return (
    <div ref={box} style={{ height, overflow: "hidden", position: "relative", background: "var(--card-muted-bg-color, #f3f5f7)" }}>
      {srcDoc ? (
        <iframe
          title="Preview"
          srcDoc={srcDoc}
          tabIndex={-1}
          scrolling="no"
          style={{ width: WIDTH, minWidth: WIDTH, maxWidth: "none", flex: "none", height: height / scale, border: 0, display: "block", transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none", background: "#fff" }}
        />
      ) : null}
    </div>
  );
}
