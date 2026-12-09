// The section editor: one frame with size and theme switches, the props panel (the section's named fields with their
// values; edits show in the frame only), click-to-select on the frame, and the prompt at the bottom with the Attach
// row. A prompt makes a new version from the version on screen; the version picker shows any version of the chain;
// Apply puts the latest version on the pages that use an earlier one.

import { Badge, Box, Button, Card, Dialog, Flex, Spinner, Stack, Text, TextArea, TextInput } from "@sanity/ui";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useClient } from "sanity";

import { ApplyVersion } from "./ApplyVersion";
import { AttachmentChips, AttachmentsInput, type EasySectionAttachment } from "./attachments";
import { chainOf } from "./chains";
import { clock, isActive, seconds, useSection, when, type Request } from "./data";
import { Frame } from "./Frame";
import { applyValue, briefWithTargets, labelOf, labelOfName, valueOf, type Field, type FieldValue } from "./marks";
import { previewDocument } from "./preview";
import type { SectionMeta } from "./chains";
import { REQUEST_TYPE } from "./schema";

const SIZES: Array<[number, string]> = [
  [375, "Mobile"],
  [768, "Tablet"],
  [1280, "Laptop"],
  [1440, "Desktop"],
];

/** The version picker: the chain newest first, with the prompt that made each version. */
function VersionPicker({
  versions,
  latestId,
  shownId,
  briefOf,
  disabled,
  onPick,
}: {
  versions: SectionMeta[];
  latestId?: string;
  shownId: string;
  briefOf: Map<string, string>;
  disabled: boolean;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const shown = versions.find((v) => v._id === shownId);
  return (
    <div ref={box} style={{ position: "relative" }}>
      <Button
        data-easy-sections-version
        fontSize={1}
        padding={2}
        mode="ghost"
        disabled={disabled}
        text={`Version ${shown?.version ?? 1}${shownId === latestId ? " (latest)" : ""} of ${versions.length} ▾`}
        onClick={() => setOpen(!open)}
      />
      {open ? (
        <Card data-easy-sections-versions radius={3} shadow={3} border padding={1} style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, zIndex: 100, width: 420, maxHeight: 420, overflow: "auto" }}>
          <Stack gap={1}>
            {[...versions].reverse().map((v) => {
              const b = briefOf.get(v._id)?.split("\n")[0];
              return (
                <Button
                  key={v._id}
                  mode="bleed"
                  padding={3}
                  selected={v._id === shownId}
                  onClick={() => {
                    onPick(v._id);
                    setOpen(false);
                  }}
                  style={{ textAlign: "left" }}
                >
                  <Stack gap={2}>
                    <Flex gap={2} align="center">
                      <Text size={1} weight="semibold">
                        v{v.version ?? 1}
                      </Text>
                      {v._id === latestId ? <Badge tone="positive">latest</Badge> : null}
                      <Text size={1} muted>
                        {when(v._createdAt)}
                      </Text>
                    </Flex>
                    {b ? (
                      <Text size={1} muted textOverflow="ellipsis">
                        {b}
                      </Text>
                    ) : null}
                  </Stack>
                </Button>
              );
            })}
          </Stack>
        </Card>
      ) : null}
    </div>
  );
}

/** The props panel: the section's fields in document order, a header per repeated item. */
function PropsPanel({
  fields,
  edits,
  active,
  locked,
  onEdit,
  onFocus,
  version,
}: {
  fields: Field[];
  edits: Record<string, FieldValue>;
  active: Set<Field>;
  locked: boolean;
  onEdit: (f: Field, v: FieldValue) => void;
  onFocus: (f: Field | null) => void;
  version?: number;
}) {
  const refs = useRef(new Map<Field, HTMLDivElement>());
  const first = fields.find((f) => active.has(f));
  useEffect(() => {
    if (first) refs.current.get(first)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [first]);
  let lastGroup = "";
  return (
    <Stack gap={3} data-easy-sections-props>
      <Flex align="baseline" gap={2}>
        <Text size={1} weight="semibold">
          Content
        </Text>
        <Text size={1} muted>
          v{version ?? 1}
        </Text>
      </Flex>
      <Text size={1} muted>
        What a page can change. Edits show in the frame only; they are not saved.
      </Text>
      {!fields.length ? (
        <Text size={1} muted>
          This version has no named fields.
        </Text>
      ) : null}
      {fields.map((f) => {
        const groupKey = f.group ? `${f.group.name}[${f.group.index}]` : "";
        const header = groupKey && groupKey !== lastGroup ? groupKey : null;
        lastGroup = groupKey;
        const v = edits[f.key] ?? valueOf(f);
        const on = active.has(f);
        return (
          <Fragment key={f.key}>
            {header ? (
              <Box paddingTop={2}>
                <Text size={1} weight="semibold">
                  {labelOfName(f.group!.name)} {f.group!.index}
                </Text>
              </Box>
            ) : null}
            <Card
              ref={(el: HTMLDivElement | null) => {
                if (el) refs.current.set(f, el);
                else refs.current.delete(f);
              }}
              data-easy-sections-field={f.key}
              padding={2}
              radius={2}
              tone={on ? "primary" : "default"}
              border={on}
              style={{ marginLeft: f.group ? 12 : 0 }}
              onMouseEnter={() => onFocus(f)}
              onMouseLeave={() => onFocus(null)}
            >
              <Stack gap={2}>
                <Flex gap={2} align="baseline">
                  <Text size={1} weight="medium">
                    {labelOfName(f.name)}
                  </Text>
                  <Text size={0} muted style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
                    {f.kind}
                  </Text>
                </Flex>
                {f.kind === "image" && typeof v === "object" ? (
                  <Stack gap={2}>
                    {v.src && !v.src.startsWith("data:") ? <img src={v.src} alt="" style={{ maxWidth: "100%", maxHeight: 90, objectFit: "contain", alignSelf: "start" }} /> : null}
                    <TextInput fontSize={1} padding={2} value={v.alt} readOnly={locked} placeholder="Alt text" onFocus={() => onFocus(f)} onChange={(e) => onEdit(f, { ...v, alt: e.currentTarget.value })} />
                    <TextInput fontSize={1} padding={2} value={v.src} readOnly={locked} placeholder="Image URL" onFocus={() => onFocus(f)} onChange={(e) => onEdit(f, { ...v, src: e.currentTarget.value })} />
                  </Stack>
                ) : f.kind === "richtext" ? (
                  <TextArea fontSize={1} padding={2} rows={3} value={String(v)} readOnly={locked} onFocus={() => onFocus(f)} onChange={(e) => onEdit(f, e.currentTarget.value)} />
                ) : (
                  <TextInput fontSize={1} padding={2} value={String(v)} readOnly={locked} onFocus={() => onFocus(f)} onChange={(e) => onEdit(f, e.currentTarget.value)} />
                )}
              </Stack>
            </Card>
          </Fragment>
        );
      })}
    </Stack>
  );
}

export function Editor({
  sectionId,
  apiVersion,
  targetType,
  instance,
  sections,
  requests,
  themes,
  onHome,
}: {
  sectionId: string;
  apiVersion: string;
  targetType: string;
  instance?: string;
  sections: SectionMeta[];
  requests: Request[];
  themes: string[];
  onHome: () => void;
}) {
  const client = useClient({ apiVersion });
  const chain = useMemo(() => chainOf(sections, sectionId), [sections, sectionId]);
  const chainIds = useMemo(() => new Set(chain?.versions.map((v) => v._id) ?? [sectionId]), [chain, sectionId]);
  const briefOf = useMemo(() => new Map(requests.flatMap((r) => (r.result?._ref && r.brief ? [[r.result._ref, r.brief] as const] : []))), [requests]);
  const latest = chain?.latest;
  const [picked, setPicked] = useState<string | null>(null);
  const shownId = picked ?? latest?._id ?? sectionId;
  const doc = useSection(apiVersion, shownId);

  const [width, setWidth] = useState(1440);
  const [theme, setTheme] = useState(themes[0] ?? "light");
  const [fields, setFields] = useState<Field[]>([]);
  const [edits, setEdits] = useState<Record<string, FieldValue>>({});
  const [selected, setSelected] = useState<Element[]>([]);
  const [focused, setFocused] = useState<Field | null>(null);
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<EasySectionAttachment[]>([]);
  const [sent, setSent] = useState<{ id: string; brief: string; text: string; at: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Preview edits belong to one version.
  useEffect(() => {
    setEdits({});
    setSelected([]);
  }, [shownId]);

  // A generation for this chain: the one sent here, or one still running from before (another tab, a reload).
  const mine = sent ? requests.find((r) => r._id === sent.id) : undefined;
  const running = mine && !isActive(mine) ? null : (mine ?? requests.find((r) => r.basedOn && chainIds.has(r.basedOn._ref) && isActive(r)) ?? null);
  const locked = Boolean(running || (sent && !mine));
  useEffect(() => {
    if (!locked) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [locked]);
  useEffect(() => {
    if (!sent || !mine) return;
    if (mine.status === "done" && mine.result?._ref) {
      setPicked(mine.result._ref);
      setSent(null);
    } else if (mine.status === "failed") {
      setError(mine.error || "The generation failed.");
      setPrompt(sent.text);
      setSent(null);
    }
  }, [sent, mine]);

  const send = useCallback(async () => {
    const text = prompt.trim();
    if (!text || locked) return;
    setError(null);
    const brief = briefWithTargets(text, selected);
    try {
      const created = await client.create({
        _type: REQUEST_TYPE,
        brief,
        basedOn: { _type: "reference", _ref: shownId, _weak: true },
        ...(instance ? { instance } : {}),
        ...(attachments.length ? { attachments } : {}),
      });
      setSent({ id: created._id, brief, text, at: Date.now() });
      setPrompt("");
      setAttachments([]);
      setSelected([]);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [prompt, locked, selected, client, shownId, instance, attachments]);

  // The frame's room: the main area's width minus its padding.
  const main = useRef<HTMLDivElement>(null);
  const frameBox = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(900);
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom(Math.max(280, el.clientWidth - 48)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const frameApi = useRef<{ offsetOf: (el: Element) => number } | null>(null);
  const setFrameApi = useCallback((api: { offsetOf: (el: Element) => number } | null) => {
    frameApi.current = api;
  }, []);

  const srcDoc = useMemo(() => (doc ? previewDocument(doc, theme as "light" | "dark") : null), [doc, theme]);
  const onLoad = useCallback(
    (_root: Element, next: Field[]) => {
      setFields(next);
      setSelected([]);
      setEdits((cur) => {
        for (const f of next) if (cur[f.key] !== undefined) applyValue(f, cur[f.key]!);
        return cur;
      });
    },
    [],
  );
  const edit = (f: Field, v: FieldValue) => {
    applyValue(f, v);
    setEdits((cur) => ({ ...cur, [f.key]: v }));
  };
  const focus = (f: Field | null) => {
    setFocused(f);
    if (f && main.current && frameBox.current && frameApi.current) {
      const top = frameBox.current.offsetTop + 26 + frameApi.current.offsetOf(f.el);
      const view = main.current;
      if (top < view.scrollTop + 40 || top > view.scrollTop + view.clientHeight - 80) view.scrollTo({ top: Math.max(0, top - 120), behavior: "smooth" });
    }
  };
  const active = useMemo(() => new Set(fields.filter((f) => selected.some((s) => s === f.el || s.contains(f.el) || f.el.contains(s)))), [fields, selected]);

  const versions = chain?.versions ?? [];
  const shown = versions.find((v) => v._id === shownId);
  const latestNumber = latest?.version ?? versions.length;
  const canApply = Boolean(latest?.basedOn);
  const pickedOlder = Boolean(picked && picked !== latest?._id);
  const openedOlder = !picked && latest && sectionId !== latest._id ? versions.find((v) => v._id === sectionId) : undefined;

  if (!doc && !chain) {
    return (
      <Card padding={5} height="fill">
        <Stack gap={4}>
          <Button mode="bleed" text="← All sections" onClick={onHome} style={{ alignSelf: "start" }} />
          <Text muted>{sections.length ? `No generated section with the id ${sectionId}.` : "Loading…"}</Text>
        </Stack>
      </Card>
    );
  }

  return (
    <Flex direction="column" height="fill" data-easy-sections-editor={shownId}>
      <Card borderBottom paddingX={3} paddingY={2}>
        <Flex align="center" gap={3} wrap="wrap">
          <Button mode="bleed" text="← Sections" onClick={onHome} data-easy-sections-home-link />
          <Box flex={1} style={{ minWidth: 160 }}>
            <Text size={2} weight="semibold" textOverflow="ellipsis">
              {doc?.name || shown?.name || "Generated section"}
            </Text>
          </Box>
          <VersionPicker versions={versions} latestId={latest?._id} shownId={shownId} briefOf={briefOf} disabled={locked} onPick={(id) => setPicked(id === latest?._id ? null : id)} />
          <Flex gap={1} data-easy-sections-sizes>
            {SIZES.map(([w, label]) => (
              <Button key={w} fontSize={1} padding={2} mode={width === w ? "default" : "ghost"} text={label} title={`${w} px`} onClick={() => setWidth(w)} />
            ))}
          </Flex>
          <Flex gap={1} data-easy-sections-themes>
            {themes.map((t) => (
              <Button key={t} fontSize={1} padding={2} mode={theme === t ? "default" : "ghost"} text={labelOfName(t)} onClick={() => setTheme(t)} />
            ))}
          </Flex>
          <Button
            data-easy-sections-apply-open
            fontSize={1}
            padding={2}
            tone="positive"
            text={`Apply v${latestNumber}…`}
            disabled={locked || !canApply}
            title={canApply ? "Put the latest version on the pages that use an earlier one" : "Only one version: nothing to apply"}
            onClick={() => setApplyOpen(true)}
          />
        </Flex>
      </Card>
      {pickedOlder || openedOlder ? (
        <Card tone="caution" paddingX={4} paddingY={2} borderBottom>
          <Text size={1}>
            {pickedOlder
              ? `You are looking at v${shown?.version ?? "?"}, not the latest (v${latestNumber}). A prompt sent now makes the new latest version from v${shown?.version ?? "?"}.`
              : `You opened v${openedOlder!.version ?? "?"}; this is the latest version, v${latestNumber}. Pick another version above to see v${openedOlder!.version ?? "?"}.`}
          </Text>
        </Card>
      ) : null}
      <Flex flex={1} style={{ minHeight: 0 }}>
        <Card ref={main} tone="transparent" flex={1} padding={4} style={{ overflow: "auto", background: "var(--card-muted-bg-color)" }}>
          <div ref={frameBox} style={{ display: "flex", justifyContent: "center" }}>
            {srcDoc ? (
              <Frame
                srcDoc={srcDoc}
                width={width}
                room={room}
                selected={selected}
                onSelect={setSelected}
                focused={focused ? [focused.el] : []}
                onLoad={onLoad}
                locked={locked}
                frameRef={setFrameApi}
              />
            ) : (
              <Text muted>{doc ? "This section has no preview shell." : "Loading…"}</Text>
            )}
          </div>
        </Card>
        <Card borderLeft padding={4} style={{ width: 340, overflow: "auto", flex: "none" }}>
          <PropsPanel fields={fields} edits={edits} active={active} locked={locked} onEdit={edit} onFocus={focus} version={shown?.version ?? doc?.version} />
        </Card>
      </Flex>
      <Card borderTop padding={3} data-easy-sections-footer>
        {locked ? (
          <Flex gap={3} align="flex-start">
            <Spinner muted style={{ marginTop: 2 }} />
            <Stack gap={2} flex={1}>
              <Text size={1}>
                {running?.status === "running" ? "Generating the next version…" : "Waiting for the generator…"}{" "}
                {clock(now - (sent?.at ?? Date.parse(running?._createdAt ?? new Date().toISOString())))}
              </Text>
              <Card padding={2} radius={2} tone="transparent" style={{ borderLeft: "3px solid var(--card-border-color)" }}>
                <Text size={1} muted style={{ whiteSpace: "pre-wrap" }}>
                  {(sent?.brief ?? running?.brief ?? "").slice(0, 600)}
                </Text>
              </Card>
              <Text size={1} muted>
                Takes 1–2 minutes. The section and the versions are locked until the new version is ready; you can leave and come back.
              </Text>
            </Stack>
          </Flex>
        ) : (
          <Stack gap={2}>
            {selected.length ? (
              <Flex gap={2} wrap="wrap" align="center" data-easy-sections-targets>
                <Text size={1} muted>
                  About:
                </Text>
                {selected.map((el, i) => (
                  <Badge key={i} tone="primary" padding={2} style={{ cursor: "pointer" }} title="Remove" onClick={() => setSelected(selected.filter((x) => x !== el))}>
                    {labelOf(el)} ×
                  </Badge>
                ))}
              </Flex>
            ) : null}
            <Flex gap={2} align="flex-end">
              <Box flex={1}>
                <TextArea
                  data-easy-sections-refine-prompt
                  fontSize={1}
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder={
                    selected.length
                      ? "What to change in the selected elements? Enter sends, Shift+Enter is a new line."
                      : `What to change in v${shown?.version ?? doc?.version ?? 1}? Select elements on the frame to point at them. Enter sends.`
                  }
                />
              </Box>
              <Button data-easy-sections-refine tone="primary" text="Send" disabled={!prompt.trim()} onClick={() => void send()} />
            </Flex>
            <AttachmentsInput value={attachments} onChange={setAttachments} />
            {error ? (
              <Card padding={2} radius={2} tone="critical" border data-easy-sections-error>
                <Text size={1}>{error}</Text>
              </Card>
            ) : null}
            {(() => {
              const r = requests.find((x) => x.result?._ref === shownId);
              return r?.notes ? (
                <Card padding={2} radius={2} tone="caution" border>
                  <Text size={1}>{r.notes}</Text>
                </Card>
              ) : r?.status === "done" ? (
                <Text size={0} muted>
                  v{shown?.version ?? doc?.version}: {seconds(r.modelMs)} · {r.lintErrors ?? 0} lint errors · ${Number(r.usage?.cost ?? 0).toFixed(3)} · {r.model}
                </Text>
              ) : null;
            })()}
          </Stack>
        )}
      </Card>
      {applyOpen && latest ? (
        <Dialog id="easy-sections-apply" header={`Apply v${latestNumber} to the pages`} width={1} onClose={() => setApplyOpen(false)} onClickOutside={() => setApplyOpen(false)}>
          <Box padding={4}>
            <ApplyVersion sectionId={latest._id} targetType={targetType} apiVersion={apiVersion} />
          </Box>
        </Dialog>
      ) : null}
    </Flex>
  );
}
