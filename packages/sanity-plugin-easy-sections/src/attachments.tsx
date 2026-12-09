// Attachments of a request: what the section should use, picked next to the prompt. Four kinds:
// - image: an image asset of the dataset; the section shows it as a content image;
// - document: any content document; its content becomes the section's copy and data;
// - link: a page of the site; links and buttons that point to it get its path as href;
// - section: an existing generated section the new one should look like (layout, card anatomy, spacing).
// The request stores them as small objects (`ref` is the picked document's id); the Function resolves them into text
// for the model. The plugin does not know the project's schema: the pickers work on any document type, and the plugin
// options (`attachments`) narrow them.
import { Box, Button, Card, Dialog, Flex, Select, Spinner, Stack, Text, TextInput } from "@sanity/ui";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useClient, useSchema, type ObjectSchemaType, type SchemaType } from "sanity";

import { previewDocument, type SectionDoc } from "./preview";
import { DESIGN_SYSTEM_TYPE, REQUEST_TYPE } from "./schema";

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

type Settings = { apiVersion: string; targetType: string; attachments: AttachmentOptions | false };
const DEFAULTS: Settings = { apiVersion: "2025-01-01", targetType: "generatedSection", attachments: {} };
const SettingsContext = createContext<Settings | null>(null);

/** Gives the plugin options to the attachment pickers anywhere in the Studio (the plugin wraps the Studio layout in it). */
export function EasySectionsSettings({ value, children }: { value: Settings; children: ReactNode }) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

const useSettings = () => useContext(SettingsContext) ?? DEFAULTS;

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

/** The attachments as chips; with `onChange`, each chip has a remove button. */
export function AttachmentChips({ value, onChange }: { value?: EasySectionAttachment[] | null; onChange?: (next: EasySectionAttachment[]) => void }) {
  if (!value?.length) return null;
  return (
    <Flex gap={2} wrap="wrap" data-easy-sections-attachments>
      {value.map((a) => (
        <Card key={a._key} radius={2} border paddingX={2} paddingY={1} tone="transparent" data-easy-sections-attachment={a.kind}>
          <Flex align="center" gap={2}>
            {a.kind === "image" && a.url ? <img src={`${a.url}?w=48&h=48&fit=crop`} alt="" width={20} height={20} style={{ objectFit: "cover", borderRadius: 2 }} /> : null}
            <Text size={0} muted>
              {CHIP[a.kind]}
            </Text>
            <Text size={1} textOverflow="ellipsis" style={{ maxWidth: 260 }}>
              {a.kind === "link" && a.path ? `${a.title} (${a.path})` : a.title}
            </Text>
            {onChange ? (
              <Button fontSize={0} padding={1} mode="bleed" text="✕" aria-label={`Remove ${a.title}`} onClick={() => onChange(value.filter((x) => x._key !== a._key))} />
            ) : null}
          </Flex>
        </Card>
      ))}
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

type PickerProps = { chosen: EasySectionAttachment[]; onClose: () => void; onDone: (next: EasySectionAttachment[]) => void };

/** The selection inside a picker, started from what is attached; keeps the attachments' keys. */
function useSelection(kind: AttachmentKind, chosen: EasySectionAttachment[]) {
  const [picked, setPicked] = useState(() => new Map(chosen.map((a) => [a.ref, a])));
  const limit = ATTACHMENT_LIMITS[kind];
  const toggle = (a: Omit<EasySectionAttachment, "_key" | "_type" | "kind">) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(a.ref)) next.delete(a.ref);
      else next.set(a.ref, { _key: newKey(), _type: "easySectionAttachment", kind, ...a });
      return next;
    });
  return { picked, toggle, limit };
}

function PickerFooter({ count, limit, onClose, onDone, noun }: { count: number; limit: number; onClose: () => void; onDone: () => void; noun: string }) {
  return (
    <Flex align="center" gap={2} padding={3}>
      <Box flex={1}>
        <Text size={1} muted>
          {count > limit ? `At most ${limit} ${noun}.` : `${count} selected`}
        </Text>
      </Box>
      <Button mode="ghost" text="Cancel" onClick={onClose} />
      <Button tone="primary" text="Use selected" disabled={count > limit} onClick={onDone} data-easy-sections-attach-done />
    </Flex>
  );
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

const matchOf = (q: string) => (q.trim() ? `${q.trim()}*` : "");

type ImageRow = { _id: string; url: string; originalFilename?: string; title?: string; altText?: string; description?: string; width?: number; height?: number };
const IMAGE_PAGE = 48;

function ImagePicker({ chosen, onClose, onDone }: PickerProps) {
  const { apiVersion } = useSettings();
  const client = useClient({ apiVersion });
  const { picked, toggle, limit } = useSelection("image", chosen);
  const [q, setQ] = useState("");
  const query = useDebounced(q);
  const [rows, setRows] = useState<ImageRow[] | null>(null);
  const [end, setEnd] = useState(IMAGE_PAGE);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setEnd(IMAGE_PAGE), [query]);
  useEffect(() => {
    let live = true;
    client
      .fetch<ImageRow[]>(
        `*[_type == "sanity.imageAsset" && ($q == "" || [originalFilename, title, altText, description] match $q)] | order(_createdAt desc)[0...$end]{_id, url, originalFilename, title, altText, description, "width": metadata.dimensions.width, "height": metadata.dimensions.height}`,
        { q: matchOf(query), end },
      )
      .then((r) => live && setRows(r))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, query, end]);
  const label = (r: ImageRow) => r.altText || r.title || r.description || r.originalFilename || r._id;
  return (
    <Dialog
      id="easy-sections-attach-image"
      header="Images for the section"
      width={3}
      onClose={onClose}
      footer={<PickerFooter count={picked.size} limit={limit} noun="images" onClose={onClose} onDone={() => onDone([...picked.values()])} />}
    >
      <Stack gap={3} padding={3}>
        <TextInput value={q} placeholder="Search by file name, title or alt text" onChange={(e) => setQ(e.currentTarget.value)} />
        {error ? <Text size={1}>{error}</Text> : null}
        {!rows ? (
          <Spinner muted />
        ) : rows.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
            {rows.map((r) => {
              const on = picked.has(r._id);
              return (
                <Card
                  key={r._id}
                  as="button"
                  radius={2}
                  border
                  padding={1}
                  tone={on ? "primary" : "default"}
                  style={{ cursor: "pointer", outline: on ? "2px solid var(--card-focus-ring-color)" : undefined }}
                  onClick={() => toggle({ ref: r._id, title: label(r), url: r.url })}
                  data-easy-sections-pick={r._id}
                >
                  <Stack gap={1}>
                    <img src={`${r.url}?w=240&h=160&fit=crop`} alt="" style={{ width: "100%", aspectRatio: "3 / 2", objectFit: "cover", display: "block", borderRadius: 2 }} />
                    <Text size={0} textOverflow="ellipsis">
                      {label(r)}
                    </Text>
                    <Text size={0} muted>
                      {r.width}×{r.height}
                    </Text>
                  </Stack>
                </Card>
              );
            })}
          </div>
        ) : (
          <Text size={1} muted>
            No images found.
          </Text>
        )}
        {rows && rows.length >= end ? <Button mode="ghost" text="Load more" onClick={() => setEnd((n) => n + IMAGE_PAGE)} /> : null}
      </Stack>
    </Dialog>
  );
}

type DocType = { name: string; title: string; titleExpr: string; pathExpr: string };
type DocRow = { _id: string; title?: unknown; path?: unknown };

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
    return list.map((t) => ({ name: t.name, title: t.title ?? t.name, titleExpr: titleExprOf(t), pathExpr: pathExprOf(t.name, opts.pagePath) }));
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

function DocumentPicker({ kind, chosen, onClose, onDone }: PickerProps & { kind: "document" | "link" }) {
  const { apiVersion } = useSettings();
  const client = useClient({ apiVersion });
  const types = useDocTypes(kind);
  const { picked, toggle, limit } = useSelection(kind, chosen);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [type, setType] = useState<string>("");
  const [q, setQ] = useState("");
  const query = useDebounced(q);
  const [rows, setRows] = useState<DocRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!types.length) return setCounts({});
    let live = true;
    const params = Object.fromEntries(types.map((t, i) => [`t${i}`, t.name]));
    const groq = `{${types.map((t, i) => `"${i}": count(*[_type == $t${i} && ${PUBLISHED}])`).join(", ")}}`;
    client
      .fetch<Record<string, number>>(groq, params)
      .then((r) => {
        if (!live) return;
        const byName = Object.fromEntries(types.map((t, i) => [t.name, r[String(i)] ?? 0]));
        setCounts(byName);
        setType((cur) => cur || types.find((t) => byName[t.name])?.name || types[0]!.name);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, types]);

  const current = types.find((t) => t.name === type);
  useEffect(() => {
    if (!current) return;
    let live = true;
    setRows(null);
    const path = kind === "link" ? `, "path": ${current.pathExpr}` : "";
    client
      .fetch<DocRow[]>(
        `*[_type == $type && ${PUBLISHED} && ($q == "" || ${current.titleExpr} match $q)] | order(_updatedAt desc)[0...60]{_id, "title": ${current.titleExpr}${path}}`,
        { type: current.name, q: matchOf(query) },
      )
      .then((r) => live && setRows(r))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, current, query, kind]);

  const header = kind === "link" ? "Pages to link to" : "Documents for the section";
  return (
    <Dialog
      id={`easy-sections-attach-${kind}`}
      header={header}
      width={2}
      onClose={onClose}
      footer={<PickerFooter count={picked.size} limit={limit} noun={kind === "link" ? "pages" : "documents"} onClose={onClose} onDone={() => onDone([...picked.values()])} />}
    >
      <Stack gap={3} padding={3}>
        {!types.length ? (
          <Text size={1} muted>
            {kind === "link" ? "No page types found: set `attachments.pageTypes` in the Easy Sections plugin options." : "No document types found."}
          </Text>
        ) : (
          <Flex gap={2}>
            <Select value={type} onChange={(e) => setType(e.currentTarget.value)} style={{ minWidth: 180 }} data-easy-sections-attach-type>
              {types.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.title}
                  {counts ? ` (${counts[t.name] ?? 0})` : ""}
                </option>
              ))}
            </Select>
            <Box flex={1}>
              <TextInput value={q} placeholder="Search by title" onChange={(e) => setQ(e.currentTarget.value)} />
            </Box>
          </Flex>
        )}
        {error ? <Text size={1}>{error}</Text> : null}
        {current && !rows ? <Spinner muted /> : null}
        {rows?.length === 0 ? (
          <Text size={1} muted>
            Nothing found.
          </Text>
        ) : null}
        <Stack gap={1}>
          {(rows ?? []).map((r) => {
            const title = textOf(r.title) || r._id;
            const path = kind === "link" ? normalizePath(r.path) : null;
            const on = picked.has(r._id);
            const blocked = kind === "link" && !path;
            return (
              <Card
                key={r._id}
                as="button"
                padding={2}
                radius={2}
                tone={on ? "primary" : "default"}
                border={on}
                disabled={blocked}
                style={{ cursor: blocked ? "not-allowed" : "pointer", textAlign: "left" }}
                onClick={() => !blocked && toggle({ ref: r._id, title, ...(path ? { path } : {}) })}
                data-easy-sections-pick={r._id}
              >
                <Flex align="center" gap={2}>
                  <Text size={1}>{on ? "☑" : "☐"}</Text>
                  <Box flex={1}>
                    <Text size={1} textOverflow="ellipsis">
                      {title}
                    </Text>
                  </Box>
                  {kind === "link" ? (
                    <Text size={0} muted>
                      {path ?? "no path"}
                    </Text>
                  ) : null}
                </Flex>
              </Card>
            );
          })}
        </Stack>
      </Stack>
    </Dialog>
  );
}

type SectionRow = { _id: string; name?: string };

function SectionPicker({ chosen, onClose, onDone }: PickerProps) {
  const { apiVersion, targetType } = useSettings();
  const client = useClient({ apiVersion });
  const { picked, toggle, limit } = useSelection("section", chosen);
  const [q, setQ] = useState("");
  const query = useDebounced(q);
  const [rows, setRows] = useState<SectionRow[] | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [doc, setDoc] = useState<SectionDoc | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    client
      .fetch<SectionRow[]>(`*[_type == $type && ${PUBLISHED} && defined(html) && ($q == "" || name match $q)] | order(_updatedAt desc)[0...80]{_id, name}`, { type: targetType, q: matchOf(query) })
      .then((r) => {
        if (!live) return;
        setRows(r);
        setFocus((f) => f ?? r[0]?._id ?? null);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [client, targetType, query]);

  useEffect(() => {
    setDoc(null);
    if (!focus) return;
    let live = true;
    client.fetch<SectionDoc | null>(`*[_id == $id][0]{_id, name, html, css, shell}`, { id: focus }).then((d) => live && setDoc(d));
    return () => {
      live = false;
    };
  }, [client, focus]);

  const srcDoc = useMemo(() => (doc ? previewDocument(doc, "light") : null), [doc]);
  const scale = 440 / 1200;
  return (
    <Dialog
      id="easy-sections-attach-section"
      header="Reference sections: the new section should look like these"
      width={3}
      onClose={onClose}
      footer={<PickerFooter count={picked.size} limit={limit} noun="reference sections" onClose={onClose} onDone={() => onDone([...picked.values()])} />}
    >
      <Flex gap={3} padding={3}>
        <Stack gap={2} style={{ width: 300, flex: "none" }}>
          <TextInput value={q} placeholder="Search by name" onChange={(e) => setQ(e.currentTarget.value)} />
          {error ? <Text size={1}>{error}</Text> : null}
          {!rows ? <Spinner muted /> : null}
          {rows?.length === 0 ? (
            <Text size={1} muted>
              No generated sections yet.
            </Text>
          ) : null}
          {(rows ?? []).map((r) => {
            const on = picked.has(r._id);
            return (
              <Card
                key={r._id}
                as="button"
                padding={2}
                radius={2}
                tone={on ? "primary" : r._id === focus ? "transparent" : "default"}
                border={on || r._id === focus}
                style={{ cursor: "pointer", textAlign: "left" }}
                onMouseEnter={() => setFocus(r._id)}
                onFocus={() => setFocus(r._id)}
                onClick={() => toggle({ ref: r._id, title: r.name || r._id })}
                data-easy-sections-pick={r._id}
              >
                <Flex align="center" gap={2}>
                  <Text size={1}>{on ? "☑" : "☐"}</Text>
                  <Text size={1} textOverflow="ellipsis">
                    {r.name || r._id}
                  </Text>
                </Flex>
              </Card>
            );
          })}
        </Stack>
        <Card flex={1} border radius={2} overflow="hidden" style={{ height: 900 * scale, minWidth: 1200 * scale }}>
          {srcDoc ? (
            <iframe
              title="Reference section preview"
              srcDoc={srcDoc}
              style={{ width: 1200, height: 900, border: 0, transform: `scale(${scale})`, transformOrigin: "0 0", display: "block" }}
            />
          ) : (
            <Box padding={3}>
              <Text size={1} muted>
                {focus ? "Loading the preview…" : "Point at a section to see it."}
              </Text>
            </Box>
          )}
        </Card>
      </Flex>
    </Dialog>
  );
}
