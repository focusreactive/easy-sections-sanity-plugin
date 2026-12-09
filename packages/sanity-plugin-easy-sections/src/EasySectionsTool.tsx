import { Badge, Box, Button, Card, Flex, Heading, Stack, Text, TextArea } from "@sanity/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { IntentLink } from "sanity/router";
import { useClient } from "sanity";

import { AttachmentChips, AttachmentsInput, attachmentSummary, type EasySectionAttachment } from "./attachments";
import { previewDocument, type SectionDoc } from "./preview";
import { DESIGN_SYSTEM_ID, REQUEST_TYPE } from "./schema";

type Request = {
  _id: string;
  _createdAt: string;
  brief?: string;
  status?: string;
  error?: string;
  notes?: string;
  model?: string;
  modelMs?: number;
  lintErrors?: number;
  usage?: { cost?: number };
  result?: { _ref: string };
  basedOn?: { _ref: string };
  attachments?: EasySectionAttachment[];
};

const LIST = `*[_type == $type && !(_id in path("drafts.**")) && select(defined($instance) => instance == $instance, !defined(instance))] | order(_createdAt desc)[0...30]{_id, _createdAt, brief, status, error, notes, model, modelMs, lintErrors, usage, result, basedOn, attachments}`;
const TONES: Record<string, "default" | "primary" | "positive" | "critical" | "caution"> = { queued: "default", running: "primary", done: "positive", failed: "critical" };

export type ToolOptions = { apiVersion: string; targetType: string; instance?: string };

function StatusBadge({ status }: { status?: string }) {
  const s = status ?? "queued";
  return <Badge tone={TONES[s] ?? "default"}>{s}</Badge>;
}

function seconds(ms?: number) {
  return typeof ms === "number" ? `${Math.round(ms / 1000)} s` : "";
}

type VersionDoc = SectionDoc & { version?: number; basedOn?: { _ref: string } };

function useSectionDoc(apiVersion: string, id?: string) {
  const client = useClient({ apiVersion });
  const [doc, setDoc] = useState<VersionDoc | null>(null);
  useEffect(() => {
    setDoc(null);
    if (!id) return;
    let live = true;
    client.fetch<VersionDoc | null>(`*[_id == $id][0]{_id, name, html, css, shell, version, basedOn}`, { id }).then((d) => live && setDoc(d));
    return () => {
      live = false;
    };
  }, [client, id]);
  return doc;
}

function Preview({ request, targetType, apiVersion }: { request: Request; targetType: string; apiVersion: string }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [width, setWidth] = useState<number>(1440);
  const ref = request.result?._ref;
  const doc = useSectionDoc(apiVersion, ref);
  // A refine result shows next to the section it changed.
  const previousRef = request.basedOn?._ref;
  const previous = useSectionDoc(apiVersion, previousRef);
  const [compare, setCompare] = useState(true);
  const both = Boolean(previousRef && compare);
  const srcDoc = useMemo(() => (doc ? previewDocument(doc, theme) : null), [doc, theme]);
  const previousSrcDoc = useMemo(() => (both && previous ? previewDocument(previous, theme) : null), [both, previous, theme]);
  const box = both ? 440 : 900;
  const scale = width > box ? box / width : 1;
  const frame = (title: string, html: string) => (
    <Card border radius={2} overflow="hidden" style={{ width: width * scale, height: 900 * scale }}>
      <iframe
        data-easy-sections-preview
        title={title}
        srcDoc={html}
        style={{ width, maxWidth: "none", height: 900, border: 0, transform: `scale(${scale})`, transformOrigin: "0 0", display: "block" }}
      />
    </Card>
  );
  return (
    <Stack gap={3}>
      <Flex gap={2} align="center" wrap="wrap">
        <Button mode={theme === "light" ? "default" : "ghost"} text="Light" onClick={() => setTheme("light")} />
        <Button mode={theme === "dark" ? "default" : "ghost"} text="Dark" onClick={() => setTheme("dark")} />
        <Button mode={width === 1440 ? "default" : "ghost"} text="Desktop" onClick={() => setWidth(1440)} />
        <Button mode={width === 375 ? "default" : "ghost"} text="Mobile" onClick={() => setWidth(375)} />
        {previousRef ? <Button mode={compare ? "default" : "ghost"} text="Compare with previous" onClick={() => setCompare((c) => !c)} /> : null}
        <Box flex={1} />
        {ref ? (
          <Text size={1}>
            <IntentLink intent="edit" params={{ id: ref, type: targetType }}>
              Open the generated section
            </IntentLink>
          </Text>
        ) : null}
      </Flex>
      {previousRef && doc && !doc.basedOn ? (
        <Card padding={3} radius={2} tone="caution" border>
          <Text size={1}>This result is a new section, not a changed version: the Easy Sections Function or its Blueprint is older than the plugin. Update both and redeploy.</Text>
        </Card>
      ) : null}
      {srcDoc && both ? (
        <Flex gap={3} wrap="wrap">
          <Stack gap={2}>
            <Text size={1} weight="medium">
              This version{doc?.version ? ` (v${doc.version})` : ""}
            </Text>
            {frame("Section preview", srcDoc)}
          </Stack>
          <Stack gap={2}>
            <Text size={1} muted>
              Previous version{previous?.version ? ` (v${previous.version})` : ""}
            </Text>
            {previousSrcDoc ? frame("Previous version preview", previousSrcDoc) : <Text size={1} muted>{previous ? "No preview." : "Loading…"}</Text>}
          </Stack>
        </Flex>
      ) : srcDoc ? (
        frame("Section preview", srcDoc)
      ) : (
        <Text muted size={1}>
          {ref ? "Loading the preview…" : "No section yet."}
        </Text>
      )}
    </Stack>
  );
}

export function EasySectionsTool({ apiVersion, targetType, instance }: ToolOptions) {
  const client = useClient({ apiVersion });
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<EasySectionAttachment[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState("");
  const [changeAttachments, setChangeAttachments] = useState<EasySectionAttachment[]>([]);
  const [designSystem, setDesignSystem] = useState<"checking" | "ok" | "missing">("checking");

  const load = useCallback(() => client.fetch<Request[]>(LIST, { type: REQUEST_TYPE, instance: instance ?? null }).then(setRequests), [client, instance]);

  useEffect(() => {
    void load();
    client.fetch<string | null>(`*[_id == $id][0]._id`, { id: instance ? `${DESIGN_SYSTEM_ID}.${instance}` : DESIGN_SYSTEM_ID }).then((id) => setDesignSystem(id ? "ok" : "missing"));
    const sub = client.listen(`*[_type == $type]`, { type: REQUEST_TYPE }, { visibility: "query" }).subscribe(() => void load());
    return () => sub.unsubscribe();
  }, [client, load, instance]);

  const submit = useCallback(async () => {
    setBusy(true);
    try {
      const doc = await client.create({ _type: REQUEST_TYPE, brief: prompt.trim(), ...(instance ? { instance } : {}), ...(attachments.length ? { attachments } : {}) });
      setSelected(doc._id);
      setPrompt("");
      setAttachments([]);
      await load();
    } finally {
      setBusy(false);
    }
  }, [client, prompt, attachments, load]);

  // Refine: a new request on the selected result; the Function makes a new version, the old section stays as it is.
  const refine = useCallback(
    async (sectionId: string) => {
      setBusy(true);
      try {
        const doc = await client.create({ _type: REQUEST_TYPE, brief: change.trim(), basedOn: { _type: "reference", _ref: sectionId, _weak: true }, ...(instance ? { instance } : {}), ...(changeAttachments.length ? { attachments: changeAttachments } : {}) });
        setSelected(doc._id);
        setChange("");
        setChangeAttachments([]);
        await load();
      } finally {
        setBusy(false);
      }
    },
    [client, change, changeAttachments, instance, load],
  );

  const current = requests.find((r) => r._id === selected) ?? null;
  const parent = current?.basedOn ? (requests.find((r) => r.result?._ref === current.basedOn?._ref) ?? null) : null;

  return (
    <Flex height="fill" data-easy-sections-tool>
      <Card padding={4} borderRight style={{ width: 380, overflow: "auto" }}>
        <Stack gap={4}>
          <Heading size={1}>Easy Sections</Heading>
          {designSystem === "missing" ? (
            <Card padding={3} radius={2} tone="caution" border>
              <Text size={1}>This dataset has no design system document yet. Run the Easy Sections setup in your repository first.</Text>
            </Card>
          ) : null}
          <Stack gap={2}>
            <Text size={1} weight="medium">
              Describe the section
            </Text>
            <TextArea
              data-easy-sections-prompt
              rows={7}
              value={prompt}
              onChange={(e) => setPrompt(e.currentTarget.value)}
              placeholder="A section for our pricing page: a heading, three plans with a price, five features each and a button…"
            />
            <AttachmentsInput value={attachments} onChange={setAttachments} readOnly={busy} />
            <Button data-easy-sections-generate tone="primary" text={busy ? "Sending…" : "Generate"} disabled={busy || !prompt.trim()} onClick={submit} />
            <Text size={0} muted>
              Generation runs in a Sanity Function on your model key and takes 30–90 seconds.
            </Text>
          </Stack>
          <Stack gap={2}>
            <Text size={1} weight="medium">
              Recent requests
            </Text>
            {requests.map((r) => (
              <Card
                key={r._id}
                data-easy-sections-request={r._id}
                padding={3}
                radius={2}
                border
                tone={r._id === selected ? "primary" : "default"}
                style={{ cursor: "pointer" }}
                onClick={() => setSelected(r._id)}
              >
                <Stack gap={2}>
                  <Flex gap={2} align="center">
                    <StatusBadge status={r.status} />
                    {r.basedOn ? <Badge>refine</Badge> : null}
                    <Text size={0} muted>
                      {new Date(r._createdAt).toLocaleString()}
                    </Text>
                  </Flex>
                  <Text size={1} textOverflow="ellipsis">
                    {r.brief || "(empty prompt)"}
                  </Text>
                  {r.attachments?.length ? (
                    <Text size={0} muted>
                      {attachmentSummary(r.attachments)}
                    </Text>
                  ) : null}
                  {r.status === "done" ? (
                    <Text size={0} muted>
                      {seconds(r.modelMs)} · ${Number(r.usage?.cost ?? 0).toFixed(3)} · {r.model}
                    </Text>
                  ) : null}
                </Stack>
              </Card>
            ))}
          </Stack>
        </Stack>
      </Card>
      <Box flex={1} padding={4} style={{ overflow: "auto" }}>
        {current ? (
          <Stack gap={4}>
            <Flex gap={3} align="center">
              <StatusBadge status={current.status} />
              <Text size={1} muted>
                {current.status === "done" ? `${seconds(current.modelMs)} · ${current.lintErrors ?? 0} lint errors · $${Number(current.usage?.cost ?? 0).toFixed(3)}` : current.status === "failed" ? "" : "Generating…"}
              </Text>
            </Flex>
            {current.basedOn ? (
              <Text size={1} muted>
                Change of{" "}
                {parent ? (
                  <a href="#" onClick={(e) => {
                      e.preventDefault();
                      setSelected(parent._id);
                    }}>
                    {String(parent.brief ?? "").slice(0, 80) || "the previous request"}
                  </a>
                ) : (
                  "an existing section"
                )}
              </Text>
            ) : null}
            <Text size={1}>{current.brief}</Text>
            <AttachmentChips value={current.attachments} />
            {current.error ? (
              <Card data-easy-sections-error padding={3} radius={2} tone="critical" border>
                <Text size={1}>{current.error}</Text>
              </Card>
            ) : null}
            {current.notes ? (
              <Card padding={3} radius={2} tone="caution" border>
                <Text size={1}>{current.notes}</Text>
              </Card>
            ) : null}
            {current.status === "done" && current.result?._ref ? (
              <Stack gap={2}>
                <Text size={1} weight="medium">
                  Refine this section
                </Text>
                <TextArea
                  data-easy-sections-refine-prompt
                  rows={3}
                  value={change}
                  onChange={(e) => setChange(e.currentTarget.value)}
                  placeholder="What to change? E.g. make the cards three columns, a shorter heading, add a button."
                />
                <AttachmentsInput value={changeAttachments} onChange={setChangeAttachments} readOnly={busy} />
                <Flex gap={3} align="center">
                  <Button data-easy-sections-refine tone="primary" text={busy ? "Sending…" : "Refine"} disabled={busy || !change.trim()} onClick={() => void refine(current.result!._ref)} />
                  <Text size={0} muted>
                    Makes a new version next to this one; this section stays as it is on the pages that use it.
                  </Text>
                </Flex>
              </Stack>
            ) : null}
            {current.status === "done" ? <Preview key={current._id} request={current} targetType={targetType} apiVersion={apiVersion} /> : null}
          </Stack>
        ) : (
          <Text muted>Write a prompt, or pick a request to see its section.</Text>
        )}
      </Box>
    </Flex>
  );
}
