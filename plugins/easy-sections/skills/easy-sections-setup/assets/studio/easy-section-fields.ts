// Easy Sections: the fields of a generated section, for the page item's Content input (`EasySectionFieldsInput.tsx`)
// and its validation. No React here.
//
// A generated section document holds `html` (the markup, with the marks data-text, data-richtext, data-image,
// data-link and data-group) and `schema` (JSON written by the Function):
//   { version: 1, fields: [{ name, kind, required? } | { name, kind: "group", count, fields: [{ name, kind, required? }] }] }
// A page item stores a value per field it changed, by name: `title`, or `card[2].title` for the second item of the
// group `card`.
//
// Adapt to the project (marked "Adapt"): how a generated image, link and rich text become the item's start value.
import type { Reference, ValidationContext, ValidationError } from "sanity";

export const API_VERSION = "2025-01-01";
/** The name of the value object in the schema (`easy-section.schema.ts`). */
export const VALUE_TYPE = "easySectionValue";

export const KINDS = ["text", "richtext", "image", "link"] as const;
export type FieldKind = (typeof KINDS)[number];
type LeafField = { name: string; kind: FieldKind; required?: boolean };
type SchemaField = LeafField | { name: string; kind: "group"; count: number; fields: LeafField[] };

/** One input of the Content field. `group`: the repeated item it belongs to, as a title ("Card 2"). */
export type Row = { name: string; kind: FieldKind; label: string; group?: string; required: boolean };

type Span = { _type: "span"; _key: string; text: string; marks: string[] };
export type Block = { _type: "block"; _key: string; style: "normal"; listItem?: "bullet" | "number"; level?: number; markDefs: Array<{ _type: string; _key: string; href: string }>; children: Span[] };

/** One stored value of the page item; only the part that matches `kind` is used. */
export type StoredValue = {
  _key: string;
  _type?: string;
  name?: string;
  kind?: string;
  text?: string;
  richtext?: unknown[];
  image?: { _type?: string; asset?: { _type?: string; _ref?: string }; alt?: string };
  link?: { kind?: string; url?: string; page?: { _ref?: string } };
};

/** What the section shows for a field until the page sets a value. `text`: its text, for a summary line. */
export type Generated = { text: string; blocks?: Block[]; src?: string; alt?: string; href?: string };

const isKind = (kind: unknown): kind is FieldKind => KINDS.includes(kind as FieldKind);
/** `cta-label` → "Cta label". */
export const labelOf = (name: string) => name.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());
export const newKey = () => Math.random().toString(36).slice(2, 14);

/** The section's fields in its own order; a group gives the fields of each of its items. */
export function rowsOf(schemaJson: string | null | undefined): Row[] {
  let fields: SchemaField[];
  try {
    fields = (JSON.parse(schemaJson ?? "") as { fields?: SchemaField[] }).fields ?? [];
  } catch {
    return [];
  }
  const rows: Row[] = [];
  for (const f of fields) {
    if (f.kind !== "group") {
      if (isKind(f.kind)) rows.push({ name: f.name, kind: f.kind, label: labelOf(f.name), required: Boolean(f.required) });
      continue;
    }
    for (let n = 1; n <= f.count; n++)
      for (const x of f.fields ?? [])
        if (isKind(x.kind)) rows.push({ name: `${f.name}[${n}].${x.name}`, kind: x.kind, label: labelOf(x.name), group: `${labelOf(f.name)} ${n}`, required: Boolean(x.required) });
  }
  return rows;
}

/** A value the editor emptied: the page then shows nothing for the field, and a required field is an error. */
export function isEmpty(v: StoredValue): boolean {
  if (v.kind === "text") return !v.text?.trim();
  if (v.kind === "richtext") return !(v.richtext as Block[] | undefined)?.some((b) => b?._type !== "block" || b.children?.some((c) => c._type !== "span" || c.text?.trim()));
  if (v.kind === "image") return !v.image?.asset?._ref;
  if (v.kind === "link") return v.link?.kind === "page" ? !v.link.page?._ref : !v.link?.url?.trim();
  return false;
}

/**
 * Validation of the `values` field: a required field of the picked section (data-required) cannot be emptied. A
 * field without a stored value is fine: the page shows the generated content.
 */
export async function requiredValues(values: StoredValue[] | undefined, context: ValidationContext): Promise<true | ValidationError[]> {
  const ref = (context.parent as { section?: Reference } | undefined)?.section?._ref;
  const emptied = (values ?? []).filter((v) => v?.name && isEmpty(v));
  if (!ref || !emptied.length) return true;
  const schema = await context.getClient({ apiVersion: API_VERSION }).fetch<string | null>(`*[_id == $id][0].schema`, { id: ref });
  const required = new Map(rowsOf(schema).filter((r) => r.required).map((r) => [r.name, r]));
  const errors = emptied.flatMap((v) => {
    const row = required.get(v.name ?? "");
    return row ? [{ message: `${row.group ? `${row.group}: ` : ""}${row.label} is required. Give it a value, or reset it to the generated one.`, path: [{ _key: v._key }] }] : [];
  });
  return errors.length ? errors : true;
}

// --- Reading the generated values from the section's HTML (in the browser) ---

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
/** The group item an element belongs to. Groups never nest: an inner one belongs to the outer item. */
function itemOf(el: Element): Element | null {
  let item = el.closest("[data-group]");
  for (let up = item?.parentElement?.closest("[data-group]"); up; up = up.parentElement?.closest("[data-group]")) item = up;
  return item;
}

/** The generated value of every field, by name. */
export function generatedOf(html: string): Record<string, Generated> {
  const root = new DOMParser().parseFromString(html, "text/html").body;
  const scopes = new Map<Element, string>();
  const counts = new Map<string, number>();
  for (const g of Array.from(root.querySelectorAll("[data-group]"))) {
    if (itemOf(g) !== g) continue;
    const name = g.getAttribute("data-group") ?? "";
    counts.set(name, (counts.get(name) ?? 0) + 1);
    scopes.set(g, `${name}[${counts.get(name)}].`);
  }
  const out: Record<string, Generated> = {};
  for (const el of Array.from(root.querySelectorAll("[data-text],[data-richtext],[data-image],[data-link]"))) {
    const item = itemOf(el);
    const scope = item ? (scopes.get(item) ?? "") : "";
    const put = (kind: FieldKind, value: () => Generated) => {
      const name = el.getAttribute(`data-${kind}`);
      if (name && !(scope + name in out)) out[scope + name] = value();
    };
    put("text", () => ({ text: clean(el.textContent) }));
    put("richtext", () => ({ text: clean(el.textContent), blocks: blocksOf(el) }));
    put("image", () => ({ text: clean(el.getAttribute("alt")), src: el.getAttribute("src") ?? "", alt: el.getAttribute("alt") ?? "" }));
    put("link", () => ({ text: clean(el.getAttribute("href")), href: el.getAttribute("href") ?? "" }));
  }
  return out;
}

/**
 * Adapt: a rich text container as Portable Text: paragraphs, bullet and numbered lists, bold, italic, links. The
 * link annotation here is `{ _type: "link", href }`; a project that edits rich text with its own block type and
 * another link annotation changes the `markDefs` line (or drops links).
 */
function blocksOf(container: Element): Block[] {
  const blocks: Block[] = [];
  const block = (node: Element, listItem?: "bullet" | "number", level?: number) => {
    const markDefs: Block["markDefs"] = [];
    const children: Span[] = [];
    const walk = (n: Node, marks: string[]) => {
      if (n.nodeType === 3) return void children.push({ _type: "span", _key: newKey(), text: (n.textContent ?? "").replace(/\s+/g, " "), marks });
      if (n.nodeType !== 1) return;
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") return; // a nested list: its items are blocks of their own
      if (tag === "br") return void children.push({ _type: "span", _key: newKey(), text: "\n", marks });
      let next = marks;
      if (tag === "strong" || tag === "b") next = [...marks, "strong"];
      else if (tag === "em" || tag === "i") next = [...marks, "em"];
      else if (tag === "a" && el.getAttribute("href")) {
        const _key = newKey();
        markDefs.push({ _type: "link", _key, href: el.getAttribute("href") ?? "" });
        next = [...marks, _key];
      }
      el.childNodes.forEach((c) => walk(c, next));
    };
    node.childNodes.forEach((c) => walk(c, []));
    if (children.length) {
      children[0]!.text = children[0]!.text.replace(/^ /, "");
      children.at(-1)!.text = children.at(-1)!.text.replace(/ $/, "");
    }
    const spans = children.filter((c) => c.text !== "");
    if (spans.some((c) => c.text.trim())) blocks.push({ _type: "block", _key: newKey(), style: "normal", ...(listItem ? { listItem, level } : {}), markDefs, children: spans });
  };
  const parts = Array.from(container.querySelectorAll("p, li")).filter((el) => !(el.tagName === "P" && el.closest("li")));
  if (!parts.length) block(container);
  for (const el of parts) {
    if (el.tagName === "P") {
      block(el);
      continue;
    }
    let level = 0;
    for (let list = el.closest("ul, ol"); list && container.contains(list); list = list.parentElement?.closest("ul, ol") ?? null) level++;
    block(el, el.closest("ul, ol")?.tagName === "OL" ? "number" : "bullet", Math.max(1, level));
  }
  return blocks;
}

/**
 * Adapt: the start value of an image. A generated image that is an asset of this dataset
 * (`https://cdn.sanity.io/images/<project>/<dataset>/<hash>-<w>x<h>.<ext>`) is picked; any other image starts empty,
 * and the editor uploads or selects one.
 */
function imageOf(g: Generated | undefined, project: { projectId?: string; dataset?: string }): StoredValue["image"] {
  const m = /^https:\/\/cdn\.sanity\.io\/images\/([^/]+)\/([^/]+)\/([0-9a-f]+-\d+x\d+)\.([a-z0-9]+)(?:[?#].*)?$/.exec(g?.src ?? "");
  const own = m && m[1] === project.projectId && m[2] === project.dataset;
  return { _type: "image", ...(own ? { asset: { _type: "reference", _ref: `image-${m[3]}-${m[4]}` } } : {}), ...(g?.alt ? { alt: g.alt } : {}) };
}

/**
 * Adapt: the field of the link object that says which kind of target it has, and the fields each kind owns. When the
 * editor chooses another kind, the fields of the kind they left are removed, so the stored link holds one target
 * (`LinkValueInput`). A project with its own link type names its fields here.
 */
export const LINK_KIND_FIELD = "kind";
export const LINK_KIND_FIELDS: Record<string, string[]> = { url: ["url"], page: ["page"] };

/** A form patch, as far as the two checks below read it. */
type Patch = { type: string; path: readonly unknown[]; value?: unknown };
/** A patch that sets or removes the field `name` of the object itself. */
const touches = (patch: Patch, name: string) => patch.path.length === 1 && patch.path[0] === name && (patch.type === "set" || patch.type === "unset");

/** The fields of a link to remove with this change: those of the kinds the editor did not choose. */
export function linkFieldsLeft(patches: Patch[]): string[] {
  const chosen = patches.find((p) => p.type === "set" && touches(p, LINK_KIND_FIELD))?.value;
  const keep = typeof chosen === "string" ? LINK_KIND_FIELDS[chosen] : undefined;
  if (!keep) return [];
  return [...new Set(Object.values(LINK_KIND_FIELDS).flat())].filter((name) => !keep.includes(name));
}

/** Whether this change gives an image value another image (picked, uploaded or removed): its alt text goes with it. */
export function isOtherImage(patches: Patch[], currentRef: string | undefined): boolean {
  return patches.some((p) => touches(p, "asset") && (p.type === "unset" || (p.value as { _ref?: string } | null | undefined)?._ref !== currentRef));
}

/** Adapt: the start value of a link: the generated href as a URL. A project with its own link type builds that. */
function linkOf(g: Generated | undefined): StoredValue["link"] {
  const href = g?.href?.trim() ?? "";
  return { kind: "url", ...(href && href !== "#" ? { url: href } : {}) };
}

/** The value a field starts with when the editor begins to change it: the generated one, in the item's own shape. */
export function startValue(row: Row, g: Generated | undefined, project: { projectId?: string; dataset?: string }): Partial<StoredValue> {
  if (row.kind === "text") return g?.text ? { text: g.text } : {};
  if (row.kind === "richtext") return { richtext: g?.blocks ?? [] };
  if (row.kind === "image") return { image: imageOf(g, project) };
  return { link: linkOf(g) };
}
