// Easy Sections: generate a section right in the page builder.
// While the section's reference field has no generated section picked, it offers "Describe the section" and Generate.
// Generate creates an `easySectionRequest` document (the same request the "Easy Sections" tool creates); the Sanity
// Function picks it up, and when the request is `done` the field picks its `result`.
// When a section is picked, the field offers "Change this section": the request carries `basedOn` (the picked section),
// the Function makes a new version as a new document (the old one stays as it is on other pages), and the field picks
// it. "Back to previous version" picks the section the current one was made from (its `basedOn`).
// Under the prompt, "Attach:" adds images, documents, links (pages) and reference sections for the section to use; the
// pickers come from the plugin (`AttachmentsInput`, plugin options `attachments`), the request carries them in
// `attachments`, and the Function turns them into the model's input.
//
// Placeholders the setup skill fills: __INSTANCE__ (empty string unless the Blueprint and the plugin use an instance).
import { Box, Button, Card, Flex, Spinner, Stack, Text, TextArea } from "@sanity/ui";
import { useEffect, useRef, useState } from "react";
import { set, useClient, type ObjectFieldProps, type Reference } from "sanity";
import { AttachmentChips, AttachmentsInput, type EasySectionAttachment } from "sanity-plugin-easy-sections";

const API_VERSION = "2025-01-01";
const REQUEST_TYPE = "easySectionRequest";
const INSTANCE = "__INSTANCE__";
/** A request still without a status after this long was not picked up by the Function. */
const PICKUP_MS = 60_000;

type Request = { _id: string; status?: "queued" | "running" | "done" | "failed"; error?: string; result?: { _ref: string } };
type Section = { version?: number; basedOn?: { _ref: string } };

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * The prompt box. `onPick` receives the generated section's document id. With `basedOn` (a section id) it asks what to
 * change in that section and the result is its new version.
 */
export function GenerateSection({ onPick, readOnly, basedOn, onCancel }: { onPick: (id: string) => void; readOnly?: boolean; basedOn?: string; onCancel?: () => void }) {
  const client = useClient({ apiVersion: API_VERSION });
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<EasySectionAttachment[]>([]);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [status, setStatus] = useState<Request["status"]>();
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // The parent passes a new callback on every render; keep the listener from restarting.
  const pick = useRef(onPick);
  pick.current = onPick;

  const running = Boolean(requestId) && status !== "failed";

  useEffect(() => {
    if (!requestId) return;
    let stopped = false;
    const apply = (r: Request | null | undefined) => {
      if (stopped || !r) return;
      setStatus(r.status);
      if (r.status === "done" && r.result?._ref) {
        stopped = true;
        setRequestId(null);
        pick.current(r.result._ref);
      } else if (r.status === "failed") {
        setError(r.error || "The generation failed.");
        setRequestId(null);
      }
    };
    const sub = client
      .listen<Request>(`*[_id == $id]`, { id: requestId }, { includeResult: true })
      .subscribe({ next: (e) => "result" in e && apply(e.result as Request | undefined), error: (e: Error) => setError(e.message) });
    // The request may have changed before the listener connected.
    void client.fetch<Request | null>(`*[_id == $id][0]{_id, status, error, result}`, { id: requestId }).then(apply);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stopped = true;
      sub.unsubscribe();
      clearInterval(tick);
    };
  }, [client, requestId]);

  const start = async () => {
    setError(null);
    setStatus(undefined);
    try {
      const doc = await client.create({
        _type: REQUEST_TYPE,
        brief: prompt.trim(),
        ...(basedOn ? { basedOn: { _type: "reference", _ref: basedOn, _weak: true } } : {}),
        ...(INSTANCE ? { instance: INSTANCE } : {}),
        ...(attachments.length ? { attachments } : {}),
      });
      setStartedAt(Date.now());
      setNow(Date.now());
      setRequestId(doc._id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (running) {
    const elapsed = now - startedAt;
    return (
      <Card padding={3} radius={2} border tone="primary" data-easy-sections-field="generating">
        <Stack gap={3}>
          <Flex align="center" gap={3}>
            <Spinner muted />
            <Text size={1}>
              {status === "running" ? "Generating…" : "Waiting for the generator…"} {clock(elapsed)}
            </Text>
          </Flex>
          <Card padding={3} radius={2} tone="transparent" style={{ borderLeft: "3px solid var(--card-border-color)" }}>
            <Text size={1} style={{ whiteSpace: "pre-wrap" }}>
              {prompt.trim()}
            </Text>
          </Card>
          <AttachmentChips value={attachments} />
          <Text size={1} muted>
            {basedOn
              ? "Generation takes 1–2 minutes. If you leave, the field keeps the current version; the new one appears in the section search when it is ready."
              : "Generation takes 1–2 minutes. If you leave, the section still appears in the list below when it is ready."}
          </Text>
          {!status && elapsed > PICKUP_MS ? (
            <Text size={1}>
              No generator picked the request up yet: check that the Easy Sections Function is deployed for this dataset.
            </Text>
          ) : null}
        </Stack>
      </Card>
    );
  }

  return (
    <Card padding={3} radius={2} border tone={error ? "critical" : "transparent"} data-easy-sections-field={basedOn ? "change" : "empty"}>
      <Stack gap={3}>
        <Text size={1} weight="semibold">
          {basedOn ? "Change this section" : "Describe the section"}
        </Text>
        <Text size={1} muted>
          {basedOn ? "Makes a new version of the picked section. The current version stays as it is on other pages." : "A new section in the site's design, or pick an existing one below."}
        </Text>
        <TextArea
          fontSize={1}
          rows={4}
          value={prompt}
          readOnly={readOnly}
          placeholder={basedOn ? "What to change? E.g. make the cards three columns, a shorter heading, add a button." : "What should the section show? E.g. three customer quotes with names, roles and companies."}
          onChange={(e) => setPrompt(e.currentTarget.value)}
          data-easy-sections-field-prompt
        />
        <AttachmentsInput value={attachments} onChange={setAttachments} readOnly={readOnly} />
        <Flex align="center" gap={3}>
          <Button
            fontSize={1}
            padding={3}
            tone="primary"
            text={basedOn ? "Change" : "Generate"}
            disabled={readOnly || !prompt.trim()}
            onClick={() => void start()}
            data-easy-sections-field-generate
          />
          {onCancel ? <Button fontSize={1} padding={3} mode="ghost" text="Cancel" onClick={onCancel} /> : null}
          <Box flex={1}>
            {error ? (
              <Text size={1} data-easy-sections-field-error>
                {error}
              </Text>
            ) : null}
          </Box>
        </Flex>
      </Stack>
    </Card>
  );
}

/**
 * Under a picked section: "Change this section" (opens the prompt box for a new version) and, when the section was made
 * from another one, "Back to previous version". `onPick` receives the section id to pick.
 */
export function ChangeSection({ sectionId, onPick, readOnly }: { sectionId: string; onPick: (id: string) => void; readOnly?: boolean }) {
  const client = useClient({ apiVersion: API_VERSION });
  const [section, setSection] = useState<Section | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    setSection(null);
    let live = true;
    void client.fetch<Section | null>(`*[_id == $id][0]{version, basedOn}`, { id: sectionId }).then((s) => live && setSection(s));
    return () => {
      live = false;
    };
  }, [client, sectionId]);

  if (open) return <GenerateSection key={sectionId} basedOn={sectionId} readOnly={readOnly} onPick={onPick} onCancel={() => setOpen(false)} />;
  const previous = section?.basedOn?._ref;
  return (
    <Flex align="center" gap={2} wrap="wrap" data-easy-sections-field="picked">
      <Button fontSize={1} padding={2} mode="ghost" text="Change this section" disabled={readOnly} onClick={() => setOpen(true)} data-easy-sections-field-change />
      {previous ? (
        <Button fontSize={1} padding={2} mode="ghost" text="Back to previous version" disabled={readOnly} onClick={() => onPick(previous)} data-easy-sections-field-back />
      ) : null}
      {section?.version ? (
        <Text size={1} muted>
          Version {section.version}
        </Text>
      ) : null}
    </Flex>
  );
}

/**
 * The reference field to the generated-section type: the prompt box above the default reference input while empty;
 * "Change this section" under it once a section is picked.
 */
export function GenerateSectionField(props: ObjectFieldProps<Reference>) {
  const { onChange, readOnly } = props.inputProps;
  const ref = props.value?._ref;
  if (ref)
    return (
      <Stack gap={3}>
        {props.renderDefault(props)}
        <ChangeSection sectionId={ref} readOnly={readOnly} onPick={(id) => onChange(set({ _type: "reference", _ref: id }))} />
      </Stack>
    );
  return (
    <Stack gap={3}>
      <GenerateSection readOnly={readOnly} onPick={(id) => onChange(set({ _type: "reference", _ref: id }))} />
      {props.renderDefault(props)}
    </Stack>
  );
}
