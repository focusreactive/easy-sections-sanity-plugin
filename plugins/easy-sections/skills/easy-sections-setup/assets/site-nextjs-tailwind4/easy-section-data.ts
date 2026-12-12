// Easy Sections: what the page query reads for a generated-section item, and how the item's values become the
// values the fill takes (`fill-section.ts`). Pure TypeScript: the Next.js renderer and an Astro component both use it.
//
// Placeholder the setup skill fills: __PAGE_PATH__, a GROQ expression that gives a page document's path, built from
// the probe's pageRoutes. One page type: `"/" + slug.current`. Several:
// `select(_type == "article" => "/blog/" + slug.current, "/" + slug.current)`.
//
// Adapt to the project (each place is marked "Adapt"): the rich text serializer, the link, the image URL.
import { toHTML, uriLooksSafe, type PortableTextHtmlComponents } from "@portabletext/to-html";

import type { FillValue, FillValues } from "./fill-section";

/**
 * GROQ for the generated-section item: add it to the page query's projection for the item's `_type`, the way the
 * project's other sections add theirs.
 * Adapt: a project with its own link type reads `link` with its own fragment and resolves it in `hrefOf` below.
 */
export const EASY_SECTION_PROJECTION = `
  section->{ _id, name, version, html, schema },
  values[]{
    _key, name, kind, text, richtext,
    image{ alt, "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height },
    link{ kind, url, "path": page->{ "path": __PAGE_PATH__ }.path }
  }
`;

type StoredValue = {
  name?: string | null;
  kind?: string | null;
  text?: string | null;
  richtext?: unknown[] | null;
  image?: { alt?: string | null; url?: string | null; width?: number | null; height?: number | null } | null;
  link?: { kind?: string | null; url?: string | null; path?: string | null } | null;
};

/** The generated-section item as `EASY_SECTION_PROJECTION` returns it. */
export type EasySectionData = {
  section?: { _id: string; name?: string | null; version?: number | null; html?: string | null; schema?: string | null } | null;
  values?: Array<StoredValue | null> | null;
};

/**
 * Adapt: rich text as HTML, in the markup the site gives its other rich texts. The generated container already has
 * the site's rich text class, so bare elements are right when that class styles its children. If the site puts
 * classes on the elements themselves, add them here (`block`, `list`, `listItem`, `marks`); if the site has its own
 * serializer that returns a string, call it instead.
 */
const richTextComponents: Partial<PortableTextHtmlComponents> = {};

export function richTextHtml(blocks: unknown[]): string {
  return toHTML(blocks as Parameters<typeof toHTML>[0], { components: richTextComponents, onMissingComponent: false });
}

type Block = { _type?: string; children?: Array<{ _type?: string; text?: string }> };
/** A rich text with something to show: one empty paragraph is what a cleared editor leaves. */
const hasText = (blocks: unknown[]) => (blocks as Block[]).some((b) => b?._type !== "block" || b.children?.some((c) => c._type !== "span" || c.text?.trim()));

/** Adapt: the link's href. A page link is the page's path; a page that has no path yet gives no link. */
function hrefOf(link: StoredValue["link"]): string {
  if (link?.kind === "page") {
    const path = link.path?.trim();
    return path ? `/${path.replace(/^\/+/, "")}` : "";
  }
  const url = link?.url?.trim() ?? "";
  return url && uriLooksSafe(url) ? url : "";
}

/** Adapt: the image URL the page loads (here: the Sanity CDN, at most 2000 px wide, in a format the browser takes). */
const imageSrc = (url: string) => `${url}?auto=format&fit=max&w=2000`;

/** One stored value as the fill takes it; null when the editor emptied it; undefined when it is not a value. */
function fillValueOf(v: StoredValue): FillValue | null | undefined {
  switch (v.kind) {
    case "text":
      return v.text?.trim() ? { kind: "text", text: v.text } : null;
    case "richtext":
      return v.richtext?.length && hasText(v.richtext) ? { kind: "richtext", html: richTextHtml(v.richtext) } : null;
    case "image":
      return v.image?.url
        ? { kind: "image", src: imageSrc(v.image.url), alt: v.image.alt ?? "", width: v.image.width ?? undefined, height: v.image.height ?? undefined }
        : null;
    case "link": {
      const href = hrefOf(v.link);
      return href ? { kind: "link", href } : null;
    }
    default:
      return undefined;
  }
}

/** The item's values by field name (`title`, `card[2].title`); the first value of a name counts. */
export function fillValuesOf(values: EasySectionData["values"]): FillValues {
  const out: FillValues = {};
  for (const v of values ?? []) {
    if (!v?.name || v.name in out) continue;
    const value = fillValueOf(v);
    if (value !== undefined) out[v.name] = value;
  }
  return out;
}
