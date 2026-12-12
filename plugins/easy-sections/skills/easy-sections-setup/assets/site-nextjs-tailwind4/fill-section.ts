// Easy Sections: put a page's values into a generated section's HTML, by field name.
// A generated section marks what an editor may change: data-text, data-richtext, data-image, data-link, and
// data-group on each repeated item. A field's name is the mark's value; inside a group it is `card[2].title`
// (the second item of the group `card`, counted in markup order).
//
// Pure TypeScript on a real HTML parser: no DOM, no React. It runs in a server component, in Astro, in a script.
// Copy it as it is; nothing here depends on the project.
import { parseFragment, serialize, type DefaultTreeAdapterTypes } from "parse5";

type Element = DefaultTreeAdapterTypes.Element;
type ParentNode = DefaultTreeAdapterTypes.ParentNode;

export type FillValue =
  | { kind: "text"; text: string }
  /** `html`: the rich text already rendered by the site's serializer; it becomes the container's content. */
  | { kind: "richtext"; html: string }
  | { kind: "image"; src: string; alt?: string; width?: number; height?: number }
  | { kind: "link"; href: string };

/**
 * Values by field name. A name that is missing keeps the generated content. `null` is a field the editor emptied:
 * a text, a rich text or an image is removed with its element, a link loses its `href`.
 */
export type FillValues = Record<string, FillValue | null>;

const KINDS = ["text", "richtext", "image", "link"] as const;

const isElement = (node: DefaultTreeAdapterTypes.Node): node is Element => "tagName" in node;
const attrOf = (el: Element, name: string) => el.attrs.find((a) => a.name === name)?.value;
const dropAttrs = (el: Element, ...names: string[]) => void (el.attrs = el.attrs.filter((a) => !names.includes(a.name)));
function setAttr(el: Element, name: string, value: string) {
  const attr = el.attrs.find((a) => a.name === name);
  if (attr) attr.value = value;
  else el.attrs.push({ name, value });
}

/**
 * Sets one value on its element. Returns "removed" when the element is gone, "replaced" when its content was
 * replaced (the marks it contained are gone with it), else "kept".
 */
function apply(el: Element, parent: ParentNode, kind: (typeof KINDS)[number], value: FillValue | null): "removed" | "replaced" | "kept" {
  if (value === null) {
    if (kind === "link") {
      dropAttrs(el, "href");
      return "kept";
    }
    parent.childNodes.splice(parent.childNodes.indexOf(el), 1);
    return "removed";
  }
  // A value of another kind than the mark (the field changed its kind in a newer version) is ignored.
  if (value.kind !== kind) return "kept";
  if (value.kind === "text") {
    el.childNodes = [{ nodeName: "#text", value: value.text, parentNode: el }];
    return "replaced";
  }
  if (value.kind === "richtext") {
    el.childNodes = parseFragment(el, value.html, {}).childNodes;
    for (const child of el.childNodes) child.parentNode = el;
    return "replaced";
  }
  if (value.kind === "image") {
    if (el.tagName !== "img") return "kept";
    setAttr(el, "src", value.src);
    if (value.alt !== undefined) setAttr(el, "alt", value.alt);
    // The generated candidates describe the generated image.
    dropAttrs(el, "srcset", "sizes");
    if (value.width && value.height && attrOf(el, "width") !== undefined && attrOf(el, "height") !== undefined) {
      setAttr(el, "width", String(value.width));
      setAttr(el, "height", String(value.height));
    }
    return "kept";
  }
  if (el.tagName === "a") setAttr(el, "href", value.href);
  return "kept";
}

/** The section's HTML with the values set. Names the section does not have are ignored. */
export function fillSection(html: string, values: FillValues): string {
  const root = parseFragment(html);
  const items = new Map<string, number>();
  const walk = (parent: ParentNode, scope: string) => {
    for (const node of [...parent.childNodes]) {
      if (!isElement(node)) continue;
      // Groups never nest: a group inside an item belongs to that item.
      const group = scope ? undefined : attrOf(node, "data-group");
      if (group) items.set(group, (items.get(group) ?? 0) + 1);
      const inner = group ? `${group}[${items.get(group)}].` : scope;
      let state: ReturnType<typeof apply> = "kept";
      for (const kind of KINDS) {
        const name = attrOf(node, `data-${kind}`);
        const value = name ? values[inner + name] : undefined;
        if (value === undefined || state !== "kept") continue;
        state = apply(node, parent, kind, value);
      }
      if (state === "kept") walk(node, inner);
    }
  };
  walk(root, "");
  return serialize(root);
}
