import { Badge, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { useCallback, useEffect, useState } from "react";
import { IntentLink } from "sanity/router";
import { useClient, type SanityClient } from "sanity";

import { REQUEST_TYPE } from "./schema";

type Usage = { id: string; type: string; title: string; hasDraft: boolean };
type Outcome = { status: "changed" | "skipped" | "failed"; message: string };
type Doc = Record<string, unknown> & { _id: string; _type: string; _rev?: string };

const RAW = { perspective: "raw" as const };
const draftId = (id: string) => `drafts.${id}`;
const publishedId = (id: string) => id.replace(/^drafts\./, "");

/** The ids of the chain above a section: its `basedOn`, that one's `basedOn`, up to the original. */
async function earlierVersions(client: SanityClient, sectionId: string): Promise<string[]> {
  const out: string[] = [];
  let id: string | undefined = sectionId;
  for (let i = 0; id && i < 100; i++) {
    const doc: { basedOn?: { _ref?: string } } | null = await client.fetch(`*[_id == $id][0]{basedOn}`, { id }, RAW);
    id = doc?.basedOn?._ref;
    if (!id || id === sectionId || out.includes(id)) break;
    out.push(id);
  }
  return out;
}

/** Patch paths (`a[_key=="k"].b._ref`) of every reference in `value` to one of `ids`. */
export function referencePaths(value: unknown, ids: Set<string>, path = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => {
      const key = item && typeof item === "object" && typeof (item as { _key?: unknown })._key === "string" ? (item as { _key: string })._key : null;
      return referencePaths(item, ids, `${path}[${key ? `_key=="${key}"` : i}]`);
    });
  }
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const own = typeof o._ref === "string" && ids.has(o._ref) && path ? [`${path}._ref`] : [];
    const inner = Object.entries(o)
      .filter(([k]) => k !== "_ref")
      .flatMap(([k, v]) => referencePaths(v, ids, path ? `${path}.${k}` : k));
    return [...own, ...inner];
  }
  return [];
}

/** Point every reference to an earlier version in one document to `sectionId`, in its draft only. */
async function applyTo(client: SanityClient, id: string, earlier: Set<string>, sectionId: string): Promise<Outcome> {
  const [draft, published] = await Promise.all([client.getDocument<Doc>(draftId(id)), client.getDocument<Doc>(id)]);
  const base = draft ?? published;
  if (!base) return { status: "failed", message: "The document is gone." };
  const paths = referencePaths(base, earlier);
  if (!paths.length) return { status: "skipped", message: draft ? "The draft already uses this version." : "Already uses this version." };
  const set = Object.fromEntries(paths.map((p) => [p, sectionId]));
  if (draft) {
    await client.patch(draft._id).ifRevisionId(draft._rev ?? "").set(set).commit();
    return { status: "changed", message: `${paths.length} reference${paths.length === 1 ? "" : "s"} changed in the existing draft.` };
  }
  const { _rev, _updatedAt, ...copy } = base;
  void _rev;
  void _updatedAt;
  await client
    .transaction()
    .createIfNotExists({ ...copy, _id: draftId(id) })
    .patch(draftId(id), (p) => p.set(set))
    .commit();
  return { status: "changed", message: `${paths.length} reference${paths.length === 1 ? "" : "s"} changed in a new draft.` };
}

/**
 * "Apply": for a refined section (one with `basedOn`), the documents that use an earlier version of its chain, and a
 * button that points them to this version. Writes drafts only; the editor publishes them.
 */
export function ApplyVersion({ sectionId, targetType, apiVersion }: { sectionId: string; targetType: string; apiVersion: string }) {
  const client = useClient({ apiVersion });
  const [earlier, setEarlier] = useState<string[] | null>(null);
  const [usages, setUsages] = useState<Usage[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (ids: string[]) => {
      const rows = await client.fetch<Array<{ _id: string; _type: string; title?: string }>>(
        `*[references($ids) && !(_id in path("versions.**")) && !(_type in [$requestType, $targetType])]{_id, _type, "title": coalesce(title, name, internalName, heading, slug.current)}`,
        { ids, requestType: REQUEST_TYPE, targetType },
        RAW,
      );
      const byId = new Map<string, Usage>();
      for (const r of rows) {
        const id = publishedId(r._id);
        const prev = byId.get(id);
        byId.set(id, { id, type: r._type, title: prev?.title && prev.title !== id ? prev.title : r.title || id, hasDraft: Boolean(prev?.hasDraft) || r._id !== id });
      }
      setUsages([...byId.values()].sort((a, b) => a.title.localeCompare(b.title)));
    },
    [client, targetType],
  );

  useEffect(() => {
    setEarlier(null);
    setUsages(null);
    setOutcomes({});
    setLoadError(null);
    let live = true;
    earlierVersions(client, sectionId)
      .then(async (ids) => {
        if (!live) return;
        setEarlier(ids);
        if (ids.length) await load(ids);
      })
      .catch((e: Error) => live && setLoadError(e.message));
    return () => {
      live = false;
    };
  }, [client, sectionId, load]);

  const apply = useCallback(async () => {
    if (!earlier?.length || !usages?.length) return;
    setBusy(true);
    const set = new Set(earlier);
    const next: Record<string, Outcome> = {};
    for (const u of usages) {
      try {
        next[u.id] = await applyTo(client, u.id, set, sectionId);
      } catch (e) {
        next[u.id] = { status: "failed", message: (e as Error).message };
      }
      setOutcomes({ ...next });
    }
    setBusy(false);
  }, [client, earlier, usages, sectionId]);

  if (loadError) {
    return (
      <Card padding={3} radius={2} tone="critical" border>
        <Text size={1}>Could not find where this section is used: {loadError}</Text>
      </Card>
    );
  }
  if (!earlier?.length) return null;
  const changed = Object.values(outcomes).filter((o) => o.status === "changed").length;
  const done = Object.keys(outcomes).length > 0 && !busy;
  const failed = Object.values(outcomes).some((o) => o.status === "failed");

  return (
    <Card padding={3} radius={2} border data-easy-sections-apply>
      <Stack gap={3}>
        <Text size={1} weight="medium">
          Apply this version
        </Text>
        {usages === null ? (
          <Text size={1} muted>
            Looking for documents that use an earlier version…
          </Text>
        ) : usages.length === 0 ? (
          <Text size={1} muted>
            No document uses an earlier version of this section.
          </Text>
        ) : (
          <>
            <Text size={1} muted>
              {usages.length === 1 ? "This document uses" : `These ${usages.length} documents use`} an earlier version of this section
              ({earlier.length === 1 ? "the original" : `${earlier.length} earlier versions`}). Apply replaces every instance of it in{" "}
              {usages.length === 1 ? "this document" : "them"} with this version. The change goes to drafts; nothing is published.
            </Text>
            <Stack gap={2}>
              {usages.map((u) => {
                const o = outcomes[u.id];
                return (
                  <Flex key={u.id} gap={2} align="center" wrap="wrap" data-easy-sections-apply-doc={u.id}>
                    <Text size={1}>
                      <IntentLink intent="edit" params={{ id: u.id, type: u.type }}>
                        {u.title}
                      </IntentLink>
                    </Text>
                    <Text size={0} muted>
                      {u.type}
                      {u.hasDraft ? " · has a draft" : ""}
                    </Text>
                    {o ? <Badge tone={o.status === "changed" ? "positive" : o.status === "failed" ? "critical" : "default"}>{o.status}</Badge> : null}
                    {o ? (
                      <Text size={0} muted={o.status !== "failed"}>
                        {o.message}
                      </Text>
                    ) : null}
                  </Flex>
                );
              })}
            </Stack>
            <Flex gap={3} align="center">
              <Button data-easy-sections-apply-button tone="primary" text={busy ? "Applying…" : "Apply"} disabled={busy || (done && !failed)} onClick={() => void apply()} />
            </Flex>
            {done ? (
              <Card padding={3} radius={2} tone={changed ? "caution" : "default"} border>
                <Text size={1}>
                  {changed
                    ? `${changed} document${changed === 1 ? "" : "s"} changed as drafts. Open ${changed === 1 ? "it" : "each one"} from the list above and publish to put this version live.`
                    : "Nothing changed."}
                </Text>
              </Card>
            ) : null}
          </>
        )}
      </Stack>
    </Card>
  );
}
