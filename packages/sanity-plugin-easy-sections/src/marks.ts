// The section's named fields as the editor's props panel shows them, read from the marks of the rendered section
// (`data-text`, `data-richtext`, `data-image`, `data-link`, `data-group`), and the selected elements as targets for
// the next prompt. Works on the preview frame's live DOM.

export type FieldKind = "text" | "richtext" | "image" | "link";
export type FieldValue = string | { src: string; alt: string };
export type Field = {
  /** Stable within one version: `card[2].text:title`, `text:heading`. */
  key: string;
  kind: FieldKind;
  name: string;
  group?: { name: string; index: number };
  el: Element;
};

const KINDS: FieldKind[] = ["text", "richtext", "image", "link"];
/** Attributes the editor writes into the preview frame (hover, selection); never part of a target. */
export const EDITOR_ATTRS = ["data-es-hover", "data-es-sel", "data-es-field"];

/** Every named field under `root`, in document order. */
export function fieldsOf(root: Element): Field[] {
  const out: Field[] = [];
  const groupIndex = new Map<Element, number>();
  const counters = new Map<string, number>();
  for (const g of Array.from(root.querySelectorAll("[data-group]"))) {
    const name = g.getAttribute("data-group") ?? "";
    const n = (counters.get(name) ?? 0) + 1;
    counters.set(name, n);
    groupIndex.set(g, n);
  }
  for (const el of Array.from(root.querySelectorAll("[data-text],[data-richtext],[data-image],[data-link]"))) {
    const g = el.closest("[data-group]");
    const group = g && root.contains(g) ? { name: g.getAttribute("data-group") ?? "", index: groupIndex.get(g) ?? 1 } : undefined;
    for (const kind of KINDS) {
      const name = el.getAttribute(`data-${kind}`);
      if (name === null) continue;
      out.push({ key: `${group ? `${group.name}[${group.index}].` : ""}${kind}:${name}`, kind, name, group, el });
    }
  }
  return out;
}

/** The value a field shows in the panel. */
export function valueOf(f: Field): FieldValue {
  if (f.kind === "image") return { src: f.el.getAttribute("src") ?? "", alt: f.el.getAttribute("alt") ?? "" };
  if (f.kind === "link") return f.el.getAttribute("href") ?? "";
  if (f.kind === "richtext") {
    const blocks = Array.from(f.el.querySelectorAll("p, li, h3, h4"));
    return blocks.length ? blocks.map((b) => (b.textContent ?? "").replace(/\s+/g, " ").trim()).join("\n\n") : (f.el.textContent ?? "").trim();
  }
  return (f.el.textContent ?? "").replace(/\s+/g, " ").trim();
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Shows a value in the preview frame (preview only: nothing is stored). */
export function applyValue(f: Field, v: FieldValue) {
  if (f.kind === "image" && typeof v === "object") {
    f.el.setAttribute("src", v.src);
    f.el.setAttribute("alt", v.alt);
  } else if (f.kind === "link" && typeof v === "string") f.el.setAttribute("href", v);
  else if (f.kind === "richtext" && typeof v === "string")
    f.el.innerHTML = v
      .split(/\n\s*\n/)
      .map((p) => `<p>${escape(p.trim())}</p>`)
      .join("");
  else if (typeof v === "string") f.el.textContent = v;
}

/** `cta-label` → "Cta label". */
export const labelOfName = (name: string) => name.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());

const MEANINGFUL = new Set(["a", "button", "img", "svg", "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "figure", "article", "blockquote", "picture", "video", "table"]);
const MARK = "[data-text],[data-richtext],[data-image],[data-link],[data-group]";

/** The element a click on `hit` means: an icon's link or the icon, a marked element, else the nearest meaningful one. */
export function meaningful(hit: Element, root: Element): Element {
  const svg = hit.closest("svg");
  if (svg && root.contains(svg)) return svg.closest("a, button") ?? svg;
  for (let e: Element | null = hit; e && e !== root; e = e.parentElement) if (e.matches(MARK) || MEANINGFUL.has(e.tagName.toLowerCase())) return e;
  return hit;
}

const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/** In the user's words: `heading "Why teams choose Acme"`, `image "Portrait"`, `card 2`. */
export function labelOf(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const text = clip(el.textContent ?? "", 40);
  const named = (kind: string, name: string | null | undefined) => (name ? `${kind} "${clip(name, 40)}"` : kind);
  const group = el.getAttribute("data-group");
  if (group) return `${group} ${indexInGroup(el)}`;
  if (tag === "img") return named("image", el.getAttribute("alt"));
  if (tag === "svg") return "icon";
  if (tag === "a" || tag === "button") return named(/(^|\s)(bg-|border(\s|$|-))/.test(el.getAttribute("class") ?? "") ? "button" : "link", text);
  if (/^h[1-6]$/.test(tag)) return named("heading", text);
  if (tag === "p" || tag === "blockquote") return named("text", text);
  if (tag === "li") return named("item", text);
  return named(tag, text || null);
}

function indexInGroup(el: Element): number {
  const name = el.getAttribute("data-group");
  const root = el.ownerDocument.body;
  return Array.from(root.querySelectorAll(`[data-group="${CSS.escape(name ?? "")}"]`)).indexOf(el) + 1;
}

/** The marks that name `el`, for the prompt: `data-text="heading"`, in `card 2`. */
function marksText(el: Element): string {
  const own = ["text", "richtext", "image", "link", "group"].flatMap((k) => (el.hasAttribute(`data-${k}`) ? [`data-${k}="${el.getAttribute(`data-${k}`)}"`] : []));
  const g = el.parentElement?.closest("[data-group]");
  const inGroup = g ? ` in ${g.getAttribute("data-group")} ${indexInGroup(g)}` : "";
  return own.length || inGroup ? ` (${[...own, inGroup.trim()].filter(Boolean).join(", ")})` : "";
}

/** A short outer HTML of `el` without the editor's own attributes. */
export function shortHtml(el: Element, max = 300): string {
  let html = el.outerHTML;
  for (const a of EDITOR_ATTRS) html = html.replace(new RegExp(`\\s${a}(="[^"]*")?`, "g"), "");
  return clip(html, max);
}

/** The prompt sent to the generator: the user's words, then the selected elements as targets. */
export function briefWithTargets(text: string, targets: Element[]): string {
  if (!targets.length) return text.trim();
  const lines = targets.map((el) => `- ${labelOf(el)}${marksText(el)}: ${shortHtml(el)}`);
  return `${text.trim()}\n\nSelected elements (the request is about these; leave the rest as it is):\n${lines.join("\n")}`;
}
