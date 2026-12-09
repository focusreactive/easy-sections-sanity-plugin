// The tool's home: "New section" (a prompt with attachments) and every generated section as a card, one per version
// chain (its latest version), with a preview, the title, the number of versions and the last change. A new section
// still generating, or whose generation failed, shows as a card of its own until the section exists.

import { Badge, Box, Button, Card, Flex, Heading, Spinner, Stack, Text, TextArea } from "@sanity/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { useClient } from "sanity";

import { AttachmentsInput, attachmentSummary, type EasySectionAttachment } from "./attachments";
import { chainsOf, type Chain } from "./chains";
import { clock, isActive, useSection, when, type Request } from "./data";
import { previewDocument } from "./preview";
import { REQUEST_TYPE } from "./schema";

const FAILED_SHOWN_MS = 24 * 3600_000;
const THUMB_HEIGHT = 200;

/** The latest version's preview, loaded when the card scrolls into view. */
function Thumb({ id, apiVersion, theme }: { id: string; apiVersion: string; theme: string }) {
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
  const scale = w / 1440;
  return (
    <div ref={box} style={{ height: THUMB_HEIGHT, overflow: "hidden", position: "relative", background: "var(--card-muted-bg-color, #f3f5f7)" }}>
      {srcDoc ? (
        <iframe
          title="Preview"
          srcDoc={srcDoc}
          tabIndex={-1}
          scrolling="no"
          style={{ width: 1440, minWidth: 1440, maxWidth: "none", flex: "none", height: THUMB_HEIGHT / scale, border: 0, display: "block", transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none", background: "#fff" }}
        />
      ) : null}
    </div>
  );
}

function SectionCard({ chain, brief, busy, apiVersion, theme, onOpen }: { chain: Chain; brief?: string; busy: boolean; apiVersion: string; theme: string; onOpen: () => void }) {
  const n = chain.versions.length;
  return (
    <Card
      data-easy-sections-card={chain.latest._id}
      radius={3}
      border
      shadow={1}
      overflow="hidden"
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
      style={{ cursor: "pointer", display: "flex", flexDirection: "column" }}
    >
      <Thumb id={chain.latest._id} apiVersion={apiVersion} theme={theme} />
      <Card borderTop padding={3} flex={1}>
        <Stack gap={3}>
          <Flex gap={2} align="flex-start" justify="space-between">
            <Text size={2} weight="semibold">
              {chain.latest.name || "Untitled section"}
            </Text>
            {busy ? <Badge tone="primary">Generating</Badge> : <Badge>v{chain.latest.version ?? n}</Badge>}
          </Flex>
          {brief ? (
            <Text size={1} muted textOverflow="ellipsis">
              {brief.split("\n")[0]}
            </Text>
          ) : null}
          <Text size={1} muted>
            {n === 1 ? "1 version" : `${n} versions`}, last change {when(chain.updatedAt)}
          </Text>
        </Stack>
      </Card>
    </Card>
  );
}

function RequestCard({ request }: { request: Request }) {
  const [now, setNow] = useState(() => Date.now());
  const active = isActive(request);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return (
    <Card data-easy-sections-request={request._id} radius={3} border overflow="hidden" tone={active ? "primary" : "critical"}>
      <Flex align="center" justify="center" gap={3} style={{ height: THUMB_HEIGHT }}>
        {active ? <Spinner muted /> : null}
        <Text size={1} muted>
          {active ? `${request.status === "running" ? "Generating" : "Waiting for the generator"} · ${clock(now - Date.parse(request._createdAt))}` : "Generation failed"}
        </Text>
      </Flex>
      <Card borderTop padding={3} tone="inherit">
        <Stack gap={3}>
          <Text size={2} weight="semibold" textOverflow="ellipsis">
            {request.brief?.split("\n")[0] || "New section"}
          </Text>
          {request.attachments?.length ? (
            <Text size={1} muted>
              {attachmentSummary(request.attachments)}
            </Text>
          ) : null}
          {request.error ? <Text size={1}>{request.error}</Text> : null}
          <Text size={1} muted>
            Started {when(request._createdAt)}
          </Text>
        </Stack>
      </Card>
    </Card>
  );
}

export function Home({
  apiVersion,
  instance,
  sections,
  requests,
  loaded,
  designSystem,
  theme,
  onOpen,
}: {
  apiVersion: string;
  instance?: string;
  sections: Parameters<typeof chainsOf>[0];
  requests: Request[];
  loaded: boolean;
  designSystem: "checking" | "ok" | "missing";
  theme: string;
  onOpen: (sectionId: string) => void;
}) {
  const client = useClient({ apiVersion });
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<EasySectionAttachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chains = useMemo(() => chainsOf(sections), [sections]);
  const briefOf = useMemo(() => new Map(requests.flatMap((r) => (r.result?._ref && r.brief ? [[r.result._ref, r.brief] as const] : []))), [requests]);
  const pending = requests.filter((r) => !r.basedOn && (isActive(r) || (r.status === "failed" && Date.now() - Date.parse(r._createdAt) < FAILED_SHOWN_MS)));
  const refining = new Set(requests.filter((r) => r.basedOn && isActive(r)).map((r) => r.basedOn!._ref));

  const create = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await client.create({ _type: REQUEST_TYPE, brief: prompt.trim(), ...(instance ? { instance } : {}), ...(attachments.length ? { attachments } : {}) });
      setPrompt("");
      setAttachments([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box padding={[4, 5, 6]} style={{ overflow: "auto", height: "100%" }} data-easy-sections-home>
      <Stack gap={5} style={{ maxWidth: 1180, margin: "0 auto" }}>
        <Stack gap={4}>
          <Heading size={3}>Easy Sections</Heading>
          <Text muted style={{ maxWidth: 760 }}>
            Describe a section and get it in your site's design in a minute or two. Open a section to see it at every width and theme, select elements
            and ask for changes: each change makes a new version, and Apply puts the latest one on the pages that use the section.
          </Text>
        </Stack>
        {designSystem === "missing" ? (
          <Card padding={3} radius={2} tone="caution" border>
            <Text size={1}>This dataset has no design system document yet. Run the Easy Sections setup in your repository first.</Text>
          </Card>
        ) : null}
        <Card padding={4} radius={3} border shadow={1} style={{ maxWidth: 760 }}>
          <Stack gap={3}>
            <Text size={2} weight="semibold">
              New section
            </Text>
            <Text size={1} muted>
              Describe the section in your own words: what it is for, which elements it has, roughly how they sit.
            </Text>
            <TextArea
              data-easy-sections-prompt
              rows={5}
              value={prompt}
              readOnly={busy}
              onChange={(e) => setPrompt(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void create();
                }
              }}
              placeholder="A section with three short customer quotes. Each quote has the person's photo, name, role and their company's logo."
            />
            <AttachmentsInput value={attachments} onChange={setAttachments} readOnly={busy} />
            <Flex gap={3} align="center">
              <Button data-easy-sections-generate tone="primary" text={busy ? "Sending…" : "Generate"} disabled={busy || !prompt.trim()} onClick={() => void create()} />
              <Text size={1} muted>
                {error ?? "Runs in a Sanity Function on your model key, 1–2 minutes. Ctrl/⌘ + Enter sends."}
              </Text>
            </Flex>
          </Stack>
        </Card>
        <Stack gap={4}>
          <Flex align="baseline" gap={3}>
            <Heading size={1}>Sections</Heading>
            <Text size={1} muted>
              {loaded ? `${chains.length}` : "Loading…"}
            </Text>
          </Flex>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 }}>
            {pending.map((r) => (
              <RequestCard key={r._id} request={r} />
            ))}
            {chains.map((c) => (
              <SectionCard
                key={c.root}
                chain={c}
                brief={briefOf.get(c.root)}
                busy={c.versions.some((v) => refining.has(v._id))}
                apiVersion={apiVersion}
                theme={theme}
                onOpen={() => onOpen(c.latest._id)}
              />
            ))}
          </div>
          {loaded && !chains.length && !pending.length ? <Text muted>No sections yet: describe the first one above.</Text> : null}
        </Stack>
      </Stack>
    </Box>
  );
}
