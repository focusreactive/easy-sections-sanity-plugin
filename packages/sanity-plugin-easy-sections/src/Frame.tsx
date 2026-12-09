// The editor's frame: the section rendered at its CSS width in one theme, scaled down to fit. Clicking an element
// selects it (Shift adds or removes, Alt or Ctrl/⌘ takes the parent); hover and selection are outlined in the frame.
// The frame is the section's own preview document (srcdoc, same origin), so the editor reads and changes its DOM.

import { Box, Flex, Text } from "@sanity/ui";
import { useEffect, useRef, useState } from "react";

import { fieldsOf, labelOf, meaningful, type Field } from "./marks";

const STYLE = `
[data-es-hover] { outline: 2px solid #2647c7 !important; outline-offset: 1px; background-color: rgb(38 71 199 / 0.08) !important; }
[data-es-sel] { outline: 2px solid #2647c7 !important; outline-offset: 2px; box-shadow: 0 0 0 4px rgb(38 71 199 / 0.22) !important; }
[data-es-field] { outline: 2px dashed #2647c7 !important; outline-offset: 3px; }
body, body * { cursor: default !important; }
[data-rnd-html] * { pointer-events: auto !important; }
`;

export const rootOf = (doc: Document | null | undefined): Element | null => doc?.querySelector("[data-rnd-html]") ?? doc?.querySelector("main section") ?? doc?.body ?? null;

function mark(doc: Document, attr: string, els: Element[]) {
  for (const e of Array.from(doc.querySelectorAll(`[${attr}]`))) if (!els.includes(e)) e.removeAttribute(attr);
  for (const e of els) e.setAttribute(attr, "");
}

export type FrameProps = {
  srcDoc: string;
  width: number;
  /** The width the frame may take on screen. */
  room: number;
  selected: Element[];
  onSelect: (next: Element[]) => void;
  /** Elements to outline as the props panel's focus (dashed). */
  focused: Element[];
  /** Called after each load with the section's root and fields. */
  onLoad: (root: Element, fields: Field[]) => void;
  locked?: boolean;
  /** Receives the scroll offset of an element in the frame, in screen px from the frame's top. */
  frameRef?: (api: { offsetOf: (el: Element) => number } | null) => void;
};

export function Frame({ srcDoc, width, room, selected, onSelect, focused, onLoad, locked, frameRef }: FrameProps) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(600);
  const [doc, setDoc] = useState<Document | null>(null);
  const [hover, setHover] = useState<{ label: string; size: string } | null>(null);
  const scale = Math.min(1, room / width);
  const state = useRef({ selected, onSelect, onLoad, locked });
  state.current = { selected, onSelect, onLoad, locked };

  // Load: measure, inject the editor's style, report the fields, follow the height.
  useEffect(() => {
    const el = iframe.current;
    if (!el) return;
    let observer: ResizeObserver | null = null;
    const loaded = () => {
      const d = el.contentDocument;
      if (!d?.body) return;
      const style = d.createElement("style");
      style.setAttribute("data-es-style", "");
      style.textContent = STYLE;
      d.head.append(style);
      // The content's own height (the document's scroll height never shrinks below the iframe's).
      const measure = () => {
        const bottoms = Array.from(d.body.children)
          .filter((c) => c.tagName !== "SCRIPT" && c.tagName !== "STYLE")
          .map((c) => c.getBoundingClientRect().bottom + (d.defaultView?.scrollY ?? 0));
        setHeight(Math.max(120, Math.ceil(Math.max(0, ...bottoms))));
      };
      measure();
      const win = el.contentWindow as (Window & typeof globalThis) | null;
      if (win?.ResizeObserver) {
        observer = new win.ResizeObserver(measure);
        observer.observe(d.body);
      }
      setDoc(d);
      const root = rootOf(d);
      if (root) state.current.onLoad(root, fieldsOf(root));
    };
    el.addEventListener("load", loaded);
    return () => {
      el.removeEventListener("load", loaded);
      observer?.disconnect();
      setDoc(null);
    };
  }, [srcDoc]);

  useEffect(() => {
    frameRef?.(
      doc
        ? {
            offsetOf: (target) => {
              const r = target.getBoundingClientRect();
              return (r.top + (doc.defaultView?.scrollY ?? 0)) * scale;
            },
          }
        : null,
    );
  }, [doc, scale, frameRef]);

  // Pointer: hover outline and label, click selects. Links never navigate.
  useEffect(() => {
    const root = rootOf(doc);
    if (!doc || !root) return;
    const pick = (e: MouseEvent) => {
      let t = e.target as Element | null;
      // A whole-card link stretches its ::before over the card: outside the link's own box, take what is under it.
      const link = t?.closest?.("a");
      if (link) {
        const r = link.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
          t = doc.elementsFromPoint(e.clientX, e.clientY).find((x) => x !== link && !link.contains(x)) ?? t;
        }
      }
      return t && t.nodeType === 1 && root.contains(t) && t !== root ? meaningful(t, root) : null;
    };
    const move = (e: MouseEvent) => {
      if (state.current.locked) return;
      const el = pick(e);
      mark(doc, "data-es-hover", el ? [el] : []);
      if (el) {
        const r = el.getBoundingClientRect();
        setHover({ label: labelOf(el), size: `${Math.round(r.width)} × ${Math.round(r.height)}` });
      } else setHover(null);
    };
    const leave = () => {
      mark(doc, "data-es-hover", []);
      setHover(null);
    };
    const click = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (state.current.locked) return;
      const el = pick(e);
      const { selected: cur, onSelect: set } = state.current;
      if (!el) return set([]);
      if (e.shiftKey) return set(cur.includes(el) ? cur.filter((x) => x !== el) : [...cur, el]);
      if (e.altKey || e.ctrlKey || e.metaKey) {
        const last = cur[cur.length - 1] ?? el;
        const parent = last.parentElement && last.parentElement !== root && root.contains(last.parentElement) ? last.parentElement : last;
        return set([...cur.slice(0, -1), parent]);
      }
      set(cur.length === 1 && cur[0] === el ? [] : [el]);
    };
    // No focus ring from the site's own styles on a clicked link or button.
    const down = (e: MouseEvent) => e.preventDefault();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") state.current.onSelect([]);
    };
    doc.addEventListener("mousemove", move);
    doc.addEventListener("mouseleave", leave);
    doc.addEventListener("click", click, true);
    doc.addEventListener("mousedown", down, true);
    doc.addEventListener("keydown", key);
    return () => {
      doc.removeEventListener("mousemove", move);
      doc.removeEventListener("mouseleave", leave);
      doc.removeEventListener("click", click, true);
      doc.removeEventListener("mousedown", down, true);
      doc.removeEventListener("keydown", key);
    };
  }, [doc]);

  useEffect(() => {
    if (doc) mark(doc, "data-es-sel", selected);
  }, [doc, selected]);
  useEffect(() => {
    if (doc) mark(doc, "data-es-field", focused);
  }, [doc, focused]);

  return (
    <Box>
      <Flex justify="space-between" style={{ width: width * scale, minHeight: 20, marginBottom: 6 }}>
        <Text size={1} muted>
          {width} px{scale < 1 ? ` · ${Math.round(scale * 100)} %` : ""}
        </Text>
        <Text size={1} muted textOverflow="ellipsis">
          {hover ? `${hover.label} · ${hover.size}` : selected.length ? `${selected.length} selected` : "Click an element to select it"}
        </Text>
      </Flex>
      <div style={{ width: width * scale, height: height * scale, overflow: "hidden", borderRadius: 6, boxShadow: "0 1px 2px rgb(20 26 33 / 0.06), 0 6px 20px rgb(20 26 33 / 0.12)", background: "#fff" }}>
        <iframe
          ref={iframe}
          data-easy-sections-frame
          title="Section"
          srcDoc={srcDoc}
          scrolling="no"
          style={{ width, maxWidth: "none", height, border: 0, display: "block", transform: `scale(${scale})`, transformOrigin: "0 0", opacity: locked ? 0.6 : 1 }}
        />
      </div>
    </Box>
  );
}
