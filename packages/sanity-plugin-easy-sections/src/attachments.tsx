// Attachments of a request: what the section should use, picked next to the prompt. Four kinds:
// - image: an image asset of the dataset; the section shows it as a content image;
// - document: any content document; its content becomes the section's copy and data;
// - link: a page of the site; links and buttons that point to it get its path as href;
// - section: an existing generated section the new one should look like (layout, card anatomy, spacing).
// The request stores them as small objects (`ref` is the picked document's id); the Function resolves them into text
// for the model. The plugin does not know the project's schema: the pickers work on any document type, and the plugin
// options (`attachments`) narrow them.
import { Badge, Box, Button, Card, Dialog, Flex, Spinner, Stack, Text, TextInput } from "@sanity/ui";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useClient, useSchema, type ObjectSchemaType, type SchemaType } from "sanity";

import { chainsOf, type SectionMeta } from "./chains";
import { DocPreview } from "./DocPreview";
import { DESIGN_SYSTEM_TYPE, REQUEST_TYPE } from "./schema";
import { SectionThumb } from "./SectionThumb";

export type AttachmentKind = "image" | "document" | "link" | "section";

/** One attachment as the request stores it. `ref`: the picked document's id (the asset's id for an image). */
export type EasySectionAttachment = {
  _key: string;
  _type: "easySectionAttachment";
  kind: AttachmentKind;
  ref: string;
  /** A label: the image's alt or file name, the document's or page's title, the section's name. */
  title: string;
  /** link: the page's path on the site, the href the section uses. */
  path?: string;
  /** image: the asset URL, for the thumbnail. */
  url?: string;
};

export type AttachmentOptions = {
  /** Document types the "Links" picker offers as pages to link to. Default: the document types with a `slug` field. */
  pageTypes?: string[];
  /**
   * A GROQ expression for a page's path, evaluated on the page document, or one expression per page type (types left
   * out use the default). Default: `slug.current`. A path without a leading slash gets one.
   * Example: `{ page: "slug.current", article: '"/blog/" + slug.current' }`.
   */
  pagePath?: string | Record<string, string>;
  /** Document types the "Documents" picker offers. Default: every document type of the Studio except Easy Sections' own. */
  documentTypes?: string[];
};

/** At most this many attachments of each kind (the Function applies the same limits). */
export const ATTACHMENT_LIMITS: Record<AttachmentKind, number> = { image: 12, document: 6, link: 12, section: 3 };

const KINDS: Array<[AttachmentKind, string]> = [
  ["image", "Images"],
  ["document", "Documents"],
  ["link", "Links"],
  ["section", "Reference sections"],
];
const CHIP: Record<AttachmentKind, string> = { image: "Image", document: "Document", link: "Link", section: "Reference" };
const DEFAULT_PATH = "slug.current";
const PUBLISHED = `!(_id in path("drafts.**")) && !(_id in path("versions.**"))`;

type Settings = { apiVersion: string; targetType: string; instance?: string; attachments: AttachmentOptions | false };
const DEFAULTS: Settings = { apiVersion: "2025-01-01", targetType: "generatedSection", attachments: {} };
const SettingsContext = createContext<Settings | null>(null);

/** Gives the plugin options to the attachment pickers anywhere in the Studio (the plugin wraps the Studio layout in it). */
export function EasySectionsSettings({ value, children }: { value: Settings; children: ReactNode }) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** The plugin options (API version, target type, instance, attachments), or the defaults outside the plugin. */
export const useSettings = () => useContext(SettingsContext) ?? DEFAULTS;

const newKey = () => Math.random().toString(36).slice(2, 12);

/** A one-line summary of a request's attachments, for lists ("2 images · 1 link"). */
export function attachmentSummary(value?: EasySectionAttachment[] | null): string {
  const count = (k: AttachmentKind) => (value ?? []).filter((a) => a.kind === k).length;
  const word: Record<AttachmentKind, [string, string]> = { image: ["image", "images"], document: ["document", "documents"], link: ["link", "links"], section: ["reference", "references"] };
  return KINDS.map(([k]) => [k, count(k)] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${word[k][n === 1 ? 0 : 1]}`)
    .join(" · ");
}

/** The document types of picked documents and pages, for their Studio previews in the chips. */
function useTypesOf(ids: string[]) {
  const { apiVersion } = useSettings();
  const client = useClient({ apiVersion });
  const [types, setTypes] = useState<Record<string, string>>({});
  const key = ids.join(",");
  useEffect(() => {
    if (!key) return;
    let live = true;
    client.fetch<Array<{ _id: string; _type: string }>>(`*[_id in $ids]{_id, _type}`, { ids: key.split(",") }).then((r) => live && setTypes(Object.fromEntries(r.map((d) => [d._id, d._type]))));
    return () => {
      live = false;
    };
  }, [client, key]);
  return types;
}

/** A small tile for a chip: the image, the section's render, or a mark for a free link. */
function ChipMedia({ a }: { a: EasySectionAttachment }) {
  const { apiVersion } = useSettings();
  const tile = { width: 56, height: 36, flex: "none", borderRadius: 3, overflow: "hidden", background: "var(--card-muted-bg-color, #f3f5f7)" } as const;
  if (a.kind === "image" && a.url) return <img src={`${a.url}?w=112&h=72&fit=crop&auto=format`} alt="" style={{ ...tile, objectFit: "cover", display: "block" }} />;
  if (a.kind === "section")
    return (
      <div style={tile}>
        <SectionThumb id={a.ref} apiVersion={apiVersion} height={36} />
      </div>
    );
  return (
    <Flex align="center" justify="center" style={tile}>
      <Text size={1} muted>
        ↗
      </Text>
    </Flex>
  );
}

/** The attachments as chips with thumbnails; with `onChange`, each chip has a remove button. */
export function AttachmentChips({ value, onChange }: { value?: EasySectionAttachment[] | null; onChange?: (next: EasySectionAttachment[]) => void }) {
  const schema = useSchema();
  const docIds = (value ?? []).filter((a) => (a.kind === "document" || a.kind === "link") && !a.ref.startsWith(URL_REF)).map((a) => a.ref);
  const types = useTypesOf(docIds);
  if (!value?.length) return null;
  return (
    <Flex gap={2} wrap="wrap" data-easy-sections-attachments>
      {value.map((a) => {
        const schemaType = types[a.ref] ? schema.get(types[a.ref]!) : undefined;
        return (
          <Card key={a._key} radius={2} border padding={1} tone="default" data-easy-sections-attachment={a.kind} style={{ width: 300, maxWidth: "100%" }}>
            <Flex align="center" gap={2}>
              {schemaType ? (
                <Box flex={1} style={{ minWidth: 0 }}>
                  <DocPreview id={a.ref} schemaType={schemaType} />
                </Box>
              ) : (
                <>
                  <ChipMedia a={a} />
                  <Stack gap={2} flex={1} style={{ minWidth: 0 }}>
                    <Text size={1} weight="medium" textOverflow="ellipsis">
                      {a.title}
                    </Text>
                    <Text size={0} muted textOverflow="ellipsis">
                      {CHIP[a.kind]}
                      {a.path ? ` · ${a.path}` : ""}
                    </Text>
                  </Stack>
                </>
              )}
              {schemaType ? (
                <Text size={0} muted style={{ flex: "none" }}>
                  {a.kind === "link" ? a.path : CHIP[a.kind]}
                </Text>
              ) : null}
              {onChange ? (
                <Button fontSize={1} padding={2} mode="bleed" text="✕" aria-label={`Remove ${a.title}`} title="Remove" onClick={() => onChange(value.filter((x) => x._key !== a._key))} />
              ) : null}
            </Flex>
          </Card>
        );
      })}
    </Flex>
  );
}

/** The "Attach:" row (Images, Documents, Links, Reference sections), its pickers and the chips of what is attached. */
export function AttachmentsInput({ value, onChange, readOnly }: { value: EasySectionAttachment[]; onChange: (next: EasySectionAttachment[]) => void; readOnly?: boolean }) {
  const settings = useSettings();
  const [open, setOpen] = useState<AttachmentKind | null>(null);
  if (settings.attachments === false) return null;
  const of = (k: AttachmentKind) => value.filter((a) => a.kind === k);
  /** Replaces the attachments of one kind, keeping the order of the others. */
  const replace = (k: AttachmentKind, next: EasySectionAttachment[]) => {
    onChange([...value.filter((a) => a.kind !== k), ...next]);
    setOpen(null);
  };
  const props = (k: AttachmentKind) => ({ chosen: of(k), onClose: () => setOpen(null), onDone: (next: EasySectionAttachment[]) => replace(k, next) });
  return (
    <Stack gap={2}>
      <Flex align="center" gap={2} wrap="wrap">
        <Text size={1} muted>
          Attach:
        </Text>
        {KINDS.map(([k, label]) => (
          <Button
            key={k}
            fontSize={1}
            padding={2}
            mode="ghost"
            text={`${label}${of(k).length ? ` (${of(k).length})` : ""}`}
            disabled={readOnly}
            onClick={() => setOpen(k)}
            data-easy-sections-attach={k}
          />
        ))}
      </Flex>
      <AttachmentChips value={value} onChange={readOnly ? undefined : onChange} />
      {open === "image" ? <ImagePicker {...props("image")} /> : null}
      {open === "document" ? <DocumentPicker kind="document" {...props("document")} /> : null}
      {open === "link" ? <DocumentPicker kind="link" {...props("link")} /> : null}
      {open === "section" ? <SectionPicker {...props("section")} /> : null}
    </Stack>
  );
}

// ——— The picker: a dialog with search and filters on top, a grid of cards that scrolls on its own, and a footer with
// the count and "Use". Keyboard: ↓ from the search goes to the cards, arrows move between cards, Space or Enter picks,
// Ctrl/⌘ + Enter uses the selection, Esc closes.

type PickerProps = { chosen: EasySectionAttachment[]; onClose: () => void; onDone: (next: EasySectionAttachment[]) => void };
type Picked = Omit<EasySectionAttachment, "_key" | "_type" | "kind">;
/** A free link (a URL or a path typed in the links picker) has this prefix in `ref`; it is no document. */
const URL_REF = "url:";

/** The selection inside a picker, started from what is attached; keeps the attachments' keys and order. */
function useSelection(kind: AttachmentKind, chosen: EasySectionAttachment[]) {
  const [picked, setPicked] = useState(() => new Map(chosen.map((a) => [a.ref, a])));
  const [full, setFull] = useState(false);
  const limit = ATTACHMENT_LIMITS[kind];
  const toggle = useCallback(
    (a: Picked) =>
      setPicked((m) => {
        const next = new Map(m);
        if (next.has(a.ref)) next.delete(a.ref);
        else if (next.size >= limit) {
          setFull(true);
          return m;
        } else next.set(a.ref, { _key: newKey(), _type: "easySectionAttachment", kind, ...a });
        setFull(false);
        return next;
      }),
    [kind, limit],
  );
  return { picked, toggle, limit, full };
}

/** `q`, 250 ms after it stops changing. */
function useDebounced(q: string) {
  const [v, setV] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setV(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  return v;
}

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const matchOf = (q: string) => (q.trim() ? `${q.trim()}*` : "");
const PAGE = 48;

type Filter = { key: string; label: string; count?: number };

function PickerShell({
  id,
  title,
  q,
  onQ,
  placeholder,
  filters,
  filter,
  onFilter,
  top,
  selection,
  noun,
  hint,
  status,
  more,
  onMore,
  onClose,
  onDone,
  children,
}: {
  id: string;
  title: string;
  q: string;
  onQ: (q: string) => void;
  placeholder: string;
  filters?: Filter[];
  filter?: string;
  onFilter?: (key: string) => void;
  top?: ReactNode;
  selection: { picked: Map<string, EasySectionAttachment>; limit: number; full: boolean };
  noun: [string, string];
  hint: string;
  /** Shown instead of the grid: loading, nothing found, an error. */
  status?: ReactNode;
  more?: boolean;
  onMore?: () => void;
  onClose: () => void;
  onDone: () => void;
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => search.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);
  // The next page when the end of the grid scrolls into view.
  useEffect(() => {
    const el = end.current;
    if (!el || !more || !onMore) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && onMore(), { root: body.current, rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, onMore]);
  const cards = () => [...(body.current?.querySelectorAll<HTMLElement>("[data-easy-sections-pick]:not([disabled])") ?? [])];
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (!selection.full || selection.picked.size <= selection.limit) onDone();
      return;
    }
    const list = cards();
    if (e.target === search.current) {
      if (e.key === "ArrowDown" && list[0]) {
        e.preventDefault();
        list[0].focus();
      }
      return;
    }
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const top0 = list[0]!.offsetTop;
    const cols = Math.max(1, list.filter((x) => x.offsetTop === top0).length);
    const step = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols } as Record<string, number>)[e.key];
    if (!step) return;
    e.preventDefault();
    if (i + step < 0) return search.current?.focus();
    list[Math.min(list.length - 1, i + step)]?.focus();
  };
  const n = selection.picked.size;
  return (
    <Dialog
      id={id}
      header={title}
      width={3}
      onClose={onClose}
      onKeyDown={onKey}
      footer={
        <Flex align="center" gap={3} padding={3}>
          <Box flex={1}>
            <Text size={1} muted={!selection.full}>
              {selection.full ? `At most ${selection.limit} ${noun[1]}: remove one to pick another.` : `${n ? `${n} of at most ${selection.limit} selected. ` : ""}${hint}`}
            </Text>
          </Box>
          <Button mode="ghost" text="Cancel" onClick={onClose} />
          <Button tone="primary" text={n ? `Use ${n} ${noun[n === 1 ? 0 : 1]}` : "Use none"} onClick={onDone} data-easy-sections-attach-done />
        </Flex>
      }
    >
      <style>{`[data-easy-sections-pick]:focus-visible { outline: 2px solid var(--card-focus-ring-color); outline-offset: 2px; }`}</style>
      <Flex direction="column" style={{ height: "min(68vh, 760px)" }} data-easy-sections-picker>
        <Card borderBottom padding={3}>
          <Stack gap={3}>
            <TextInput ref={search} value={q} placeholder={placeholder} onChange={(e) => onQ(e.currentTarget.value)} clearButton={Boolean(q)} onClear={() => onQ("")} data-easy-sections-picker-search />
            {filters?.length ? (
              <Flex gap={1} wrap="wrap" data-easy-sections-picker-filters>
                {filters.map((f) => (
                  <Button
                    key={f.key}
                    fontSize={1}
                    padding={2}
                    mode={f.key === filter ? "default" : "ghost"}
                    tone={f.key === filter ? "primary" : "default"}
                    text={f.count === undefined ? f.label : `${f.label} · ${f.count}`}
                    onClick={() => onFilter?.(f.key)}
                    aria-pressed={f.key === filter}
                  />
                ))}
              </Flex>
            ) : null}
            {top}
          </Stack>
        </Card>
        <Box ref={body} flex={1} padding={3} style={{ overflow: "auto", minHeight: 0 }} data-easy-sections-picker-body>
          {status ? (
            <Flex justify="center" padding={5}>
              {typeof status === "string" ? (
                <Text size={1} muted>
                  {status}
                </Text>
              ) : (
                status
              )}
            </Flex>
          ) : (
            children
          )}
          {!status && more ? (
            <Flex ref={end} justify="center" padding={4}>
              <Spinner muted />
            </Flex>
          ) : null}
        </Box>
      </Flex>
    </Dialog>
  );
}

const grid = (min: number) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 10 }) as const;

/** A card to pick: an accent ring and a check when picked. */
function PickCard({ id, on, disabled, title, onToggle, padding = 2, children }: { id: string; on: boolean; disabled?: boolean; title?: string; onToggle: () => void; padding?: number; children: ReactNode }) {
  return (
    <Card
      as="button"
      type="button"
      data-easy-sections-pick={id}
      aria-pressed={on}
      disabled={disabled}
      title={title}
      radius={3}
      padding={padding}
      border
      tone={on ? "primary" : "default"}
      onClick={onToggle}
      style={{
        position: "relative",
        display: "block",
        width: "100%",
        minWidth: 0,
        textAlign: "left",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        boxShadow: on ? "inset 0 0 0 2px var(--card-focus-ring-color)" : "inset 0 0 0 1px var(--card-border-color)",
      }}
    >
      {children}
      {on ? (
        <span
          aria-hidden
          style={{ position: "absolute", top: 8, right: 8, width: 22, height: 22, borderRadius: 11, background: "var(--card-focus-ring-color)", color: "#fff", font: "600 13px/22px system-ui, sans-serif", textAlign: "center", boxShadow: "0 0 0 2px var(--card-bg-color)" }}
        >
          ✓
        </span>
      ) : null}
    </Card>
  );
}

const Mono = ({ children, accent }: { children: ReactNode; accent?: boolean }) => (
  <Text size={1} textOverflow="ellipsis" style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", color: accent ? "var(--card-link-color, var(--card-focus-ring-color))" : undefined }}>
    {children}
  </Text>
);

// ——— Images

type ImageRow = { _id: string; url: string; originalFilename?: string; title?: string; altText?: string; description?: string; width?: number; height?: number; extension?: string; _createdAt: string };

function ImagePicker({ chosen, onClose, onDone }: PickerProps) {
  const { apiVersion } = useSettings();
  const client = useClient({ apiVersion });
  const selection = useSelection("image", chosen);
  const [q, setQ] = useState("");
  const query = useDebounced(q);
  const [rows, setRows] = useState<ImageRow[] | null>(null);
  const [end, setEnd] = useState(PAGE);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setEnd(PAGE);
    setRows(null);
  }, [query]);
  useEffect(() => {
    let live = true;
    const filter = `_type == "sanity.imageAsset" && ($q == "" || [originalFilename, title, altText, description] match $q)`;
    client
      .fetch<{ rows: ImageRow[]; total: number }>(
        `{"rows": *[${filter}] | order(_createdAt desc)[0...$end]{_id, _createdAt, url, extension, originalFilename, title, altText, description, "width": metadata.dimensions.width, "height": metadata.dimensions.height}, "total": count(*[${filter}])}`,
        { q: matchOf(query), end },
      )
      .then((r) => {
        if (!live) return;
        setRows(r.rows);
        setTotal(r.total);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, query, end]);
  /** The image's own words; a hashed file name says nothing, so it is no label. */
  const label = (r: ImageRow) => r.altText || r.title || r.description || (r.originalFilename && !/^[a-f0-9]{20,}/i.test(r.originalFilename) ? r.originalFilename : "");
  const more = Boolean(rows && total !== null && rows.length < total);
  const onMore = useCallback(() => setEnd((n) => n + PAGE), []);
  return (
    <PickerShell
      id="easy-sections-attach-image"
      title="Images for the section"
      q={q}
      onQ={setQ}
      placeholder="Search by file name, title or alt text"
      filters={total !== null ? [{ key: "all", label: "All images", count: total }] : undefined}
      filter="all"
      selection={selection}
      noun={["image", "images"]}
      hint="Click images to choose them; the section shows them as content images."
      status={error ?? (!rows ? <Spinner muted /> : rows.length ? undefined : "No images found.")}
      more={more}
      onMore={onMore}
      onClose={onClose}
      onDone={() => onDone([...selection.picked.values()])}
    >
      <div style={grid(160)}>
        {(rows ?? []).map((r) => (
          <PickCard key={r._id} id={r._id} on={selection.picked.has(r._id)} title={label(r) || r.originalFilename} padding={1} onToggle={() => selection.toggle({ ref: r._id, title: label(r) || (r.width ? `Image ${r.width}×${r.height}` : "Image"), url: r.url })}>
            <Stack gap={2}>
              <div
                style={{
                  aspectRatio: "4 / 3",
                  borderRadius: 3,
                  overflow: "hidden",
                  display: "grid",
                  placeItems: "center",
                  background: "repeating-conic-gradient(rgb(128 128 128 / 0.14) 0 25%, transparent 0 50%) 0 0 / 14px 14px",
                }}
              >
                <img src={`${r.url}?w=360&h=270&fit=max&auto=format`} alt="" loading="lazy" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" }} />
              </div>
              <Stack gap={2} paddingX={1} paddingBottom={1}>
                <Text size={1} textOverflow="ellipsis" muted={!label(r)}>
                  {label(r) || "No alt text"}
                </Text>
                <Text size={0} muted textOverflow="ellipsis">
                  {[r.width && r.height ? `${r.width}×${r.height}` : null, r.extension, day(r._createdAt)].filter(Boolean).join(" · ")}
                </Text>
              </Stack>
            </Stack>
          </PickCard>
        ))}
      </div>
    </PickerShell>
  );
}

// ——— Documents and pages

type DocType = { name: string; title: string; titleExpr: string; pathExpr: string; schemaType: ObjectSchemaType };
type DocRow = { _id: string; _type: string; _updatedAt: string; title?: unknown; path?: unknown };

const SIMPLE_PATH = /^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*$/;

const isDocumentType = (t: SchemaType | undefined): t is ObjectSchemaType => Boolean(t && t.jsonType === "object" && t.type?.name === "document");

/** The GROQ expression of a type's title: its preview's title field, then common title-like fields. */
function titleExprOf(t: ObjectSchemaType): string {
  const sel = (t.preview?.select as Record<string, unknown> | undefined)?.title;
  const own = typeof sel === "string" && SIMPLE_PATH.test(sel) ? `${sel}, ` : "";
  return `coalesce(${own}title, name, heading, label, internalName, slug.current)`;
}

function pathExprOf(type: string, pagePath: AttachmentOptions["pagePath"]): string {
  if (typeof pagePath === "string") return pagePath;
  return pagePath?.[type] ?? DEFAULT_PATH;
}

/** The document types the Documents or Links picker offers, from the options or the Studio schema. */
function useDocTypes(kind: "document" | "link"): DocType[] {
  const schema = useSchema();
  const { targetType, attachments } = useSettings();
  return useMemo(() => {
    const opts = attachments || {};
    const own = new Set([REQUEST_TYPE, DESIGN_SYSTEM_TYPE, targetType]);
    const all = schema
      .getTypeNames()
      .map((n) => schema.get(n))
      .filter(isDocumentType)
      .filter((t) => !t.name.includes(".") && !own.has(t.name));
    const named = kind === "link" ? opts.pageTypes : opts.documentTypes;
    const list = named
      ? named.map((n) => all.find((t) => t.name === n)).filter((t): t is ObjectSchemaType => Boolean(t))
      : kind === "link"
        ? all.filter((t) => t.fields.some((f) => f.type.name === "slug"))
        : all;
    return list.map((t) => ({ name: t.name, title: t.title ?? t.name, titleExpr: titleExprOf(t), pathExpr: pathExprOf(t.name, opts.pagePath), schemaType: t }));
  }, [schema, targetType, attachments, kind]);
}

const textOf = (v: unknown): string | undefined => {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") return Object.values(v).find((x): x is string => typeof x === "string");
  return undefined;
};

/** A page path as an href: a leading slash unless it is already a full URL or an anchor. */
export function normalizePath(p: unknown): string | null {
  const s = textOf(p)?.trim();
  if (!s) return null;
  return /^(\/|https?:|mailto:|tel:|#)/.test(s) ? s : `/${s}`;
}

/** A GROQ `select()` over the types: each type's own expression. */
const perType = (types: DocType[], expr: (t: DocType) => string) => `select(${types.map((t, i) => `_type == $t${i} => ${expr(t)}`).join(", ")})`;

/** The free link row of the links picker: a URL or a path the section should link to, with an optional label. */
function FreeLink({ onAdd }: { onAdd: (href: string, label: string) => void }) {
  const [href, setHref] = useState("");
  const [label, setLabel] = useState("");
  const value = normalizePath(href);
  const add = () => {
    if (!value) return;
    onAdd(value, label.trim() || value);
    setHref("");
    setLabel("");
  };
  return (
    <Flex gap={2} align="center" data-easy-sections-free-link>
      <Text size={1} muted style={{ flex: "none" }}>
        Or an address:
      </Text>
      <Box flex={2}>
        <TextInput
          fontSize={1}
          value={href}
          placeholder="https://example.com/page or /pricing"
          onChange={(e) => setHref(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
              e.preventDefault();
              add();
            }
          }}
        />
      </Box>
      <Box flex={1}>
        <TextInput fontSize={1} value={label} placeholder="What it is (optional)" onChange={(e) => setLabel(e.currentTarget.value)} />
      </Box>
      <Button fontSize={1} mode="ghost" text="Add" disabled={!value} onClick={add} />
    </Flex>
  );
}

function DocumentPicker({ kind, chosen, onClose, onDone }: PickerProps & { kind: "document" | "link" }) {
  const { apiVersion } = useSettings();
  const client = useClient({ apiVersion });
  const types = useDocTypes(kind);
  const selection = useSelection(kind, chosen);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const query = useDebounced(q);
  const [rows, setRows] = useState<DocRow[] | null>(null);
  const [end, setEnd] = useState(PAGE);
  const [error, setError] = useState<string | null>(null);
  const typesKey = types.map((t) => t.name).join(",");

  // How many documents of each type the search finds: the filter chips' counts.
  useEffect(() => {
    if (!types.length) return setCounts({});
    let live = true;
    const params = { ...Object.fromEntries(types.map((t, i) => [`t${i}`, t.name])), q: matchOf(query) };
    client
      .fetch<Record<string, number>>(`{${types.map((t, i) => `"${i}": count(*[_type == $t${i} && ${PUBLISHED} && ($q == "" || ${t.titleExpr} match $q)])`).join(", ")}}`, params)
      .then((r) => live && setCounts(Object.fromEntries(types.map((t, i) => [t.name, r[String(i)] ?? 0]))))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, typesKey, query]);

  const shownTypes = useMemo(() => (filter === "all" ? types : types.filter((t) => t.name === filter)), [types, filter]);
  useEffect(() => {
    setEnd(PAGE);
    setRows(null);
  }, [filter, query]);
  useEffect(() => {
    if (!shownTypes.length) return;
    let live = true;
    const params = { ...Object.fromEntries(shownTypes.map((t, i) => [`t${i}`, t.name])), types: shownTypes.map((t) => t.name), q: matchOf(query), end };
    const path = kind === "link" ? `, "path": ${perType(shownTypes, (t) => t.pathExpr)}` : "";
    client
      .fetch<DocRow[]>(
        `*[_type in $types && ${PUBLISHED} && ($q == "" || ${perType(shownTypes, (t) => t.titleExpr)} match $q)] | order(_updatedAt desc)[0...$end]{_id, _type, _updatedAt, "title": ${perType(shownTypes, (t) => t.titleExpr)}${path}}`,
        params,
      )
      .then((r) => live && setRows(r))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, shownTypes, query, end, kind]);

  const byName = useMemo(() => new Map(types.map((t) => [t.name, t])), [types]);
  const total = counts ? shownTypes.reduce((n, t) => n + (counts[t.name] ?? 0), 0) : 0;
  const filters: Filter[] = counts
    ? [{ key: "all", label: "All", count: types.reduce((n, t) => n + (counts[t.name] ?? 0), 0) }, ...types.filter((t) => counts[t.name] || t.name === filter).map((t) => ({ key: t.name, label: t.title, count: counts[t.name] }))]
    : [];
  const more = Boolean(rows && rows.length < total);
  const onMore = useCallback(() => setEnd((n) => n + PAGE), []);
  const free = [...selection.picked.values()].filter((a) => a.ref.startsWith(URL_REF));
  const link = kind === "link";

  return (
    <PickerShell
      id={`easy-sections-attach-${kind}`}
      title={link ? "Pages to link to" : "Documents for the section"}
      q={q}
      onQ={setQ}
      placeholder={link ? "Search pages by title" : "Search documents by title"}
      filters={filters}
      filter={filter}
      onFilter={setFilter}
      top={
        link ? (
          <Stack gap={2}>
            <FreeLink onAdd={(href, label) => selection.toggle({ ref: `${URL_REF}${href}`, title: label, path: href })} />
            {free.length ? (
              <Flex gap={2} wrap="wrap">
                {free.map((a) => (
                  <Badge key={a.ref} tone="primary" padding={2} style={{ cursor: "pointer" }} title="Remove" onClick={() => selection.toggle(a)}>
                    {a.title === a.path ? a.path : `${a.title} · ${a.path}`} ✕
                  </Badge>
                ))}
              </Flex>
            ) : null}
          </Stack>
        ) : undefined
      }
      selection={selection}
      noun={link ? ["link", "links"] : ["document", "documents"]}
      hint={link ? "Links and buttons that point to these pages get their paths." : "Their content becomes the section's copy and data."}
      status={
        !types.length
          ? link
            ? "No page types found: set `attachments.pageTypes` in the Easy Sections plugin options."
            : "No document types found."
          : (error ?? (!rows ? <Spinner muted /> : rows.length ? undefined : "Nothing found."))
      }
      more={more}
      onMore={onMore}
      onClose={onClose}
      onDone={() => onDone([...selection.picked.values()])}
    >
      <div style={grid(link ? 300 : 280)}>
        {(rows ?? []).map((r) => {
          const t = byName.get(r._type);
          const title = textOf(r.title) || r._id;
          const path = link ? normalizePath(r.path) : null;
          const on = selection.picked.has(r._id);
          const blocked = link && !path;
          return (
            <PickCard key={r._id} id={r._id} on={on} disabled={blocked} title={blocked ? "This page has no path" : title} onToggle={() => !blocked && selection.toggle({ ref: r._id, title, ...(path ? { path } : {}) })}>
              <Stack gap={2}>
                <Box style={{ paddingRight: 24, pointerEvents: "none" }}>
                  {t ? <DocPreview id={r._id} schemaType={t.schemaType} /> : <Text size={1}>{title}</Text>}
                </Box>
                {link ? <Mono accent>{path ?? "no path"}</Mono> : null}
                <Flex gap={2} align="center">
                  <Badge fontSize={0} padding={1}>
                    {t?.title ?? r._type}
                  </Badge>
                  <Text size={0} muted>
                    Updated {day(r._updatedAt)}
                  </Text>
                </Flex>
              </Stack>
            </PickCard>
          );
        })}
      </div>
    </PickerShell>
  );
}

// ——— Reference sections

function SectionPicker({ chosen, onClose, onDone }: PickerProps) {
  const { apiVersion, targetType } = useSettings();
  const client = useClient({ apiVersion });
  const selection = useSelection("section", chosen);
  const [q, setQ] = useState("");
  const [sections, setSections] = useState<SectionMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    client
      .fetch<SectionMeta[]>(`*[_type == $type && ${PUBLISHED} && defined(html)]{_id, name, version, basedOn, _createdAt, _updatedAt}`, { type: targetType })
      .then((r) => live && setSections(r))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, targetType]);
  // One card per section: the latest version of each chain, newest change first.
  const chains = useMemo(() => (sections ? chainsOf(sections) : null), [sections]);
  const needle = q.trim().toLowerCase();
  const shown = (chains ?? []).filter((c) => !needle || c.versions.some((v) => (v.name ?? "").toLowerCase().includes(needle)));
  return (
    <PickerShell
      id="easy-sections-attach-section"
      title="Reference sections: the new section should look like these"
      q={q}
      onQ={setQ}
      placeholder="Search sections by name"
      filters={chains ? [{ key: "all", label: "Generated sections", count: chains.length }] : undefined}
      filter="all"
      selection={selection}
      noun={["reference section", "reference sections"]}
      hint="The new section takes their layout, card anatomy and spacing, not their copy."
      status={error ?? (!chains ? <Spinner muted /> : shown.length ? undefined : chains.length ? "No sections match." : "No generated sections yet.")}
      onClose={onClose}
      onDone={() => onDone([...selection.picked.values()])}
    >
      <div style={grid(280)}>
        {shown.map((c) => {
          const s = c.latest;
          const n = c.versions.length;
          // An older version picked before stays picked: its card is the chain's.
          const pickedId = c.versions.map((v) => v._id).find((id) => selection.picked.has(id));
          return (
            <PickCard
              key={c.root}
              id={s._id}
              on={Boolean(pickedId)}
              padding={0}
              title={s.name}
              onToggle={() => (pickedId ? selection.toggle({ ref: pickedId, title: "" }) : selection.toggle({ ref: s._id, title: s.name || s._id }))}
            >
              <div style={{ borderRadius: "inherit", overflow: "hidden" }}>
                <SectionThumb id={s._id} apiVersion={apiVersion} height={160} />
                <Card borderTop padding={3} tone="inherit">
                  <Stack gap={2}>
                    <Text size={1} weight="medium" textOverflow="ellipsis">
                      {s.name || "Untitled section"}
                    </Text>
                    <Text size={0} muted>
                      v{s.version ?? 1} · {n} version{n === 1 ? "" : "s"} · {day(c.updatedAt)}
                    </Text>
                  </Stack>
                </Card>
              </div>
            </PickCard>
          );
        })}
      </div>
    </PickerShell>
  );
}
