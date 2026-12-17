// A document's Studio preview (title, subtitle, media from its schema's `preview`), from public Studio APIs only.
// `Preview` from `sanity` was the simple way, but Studio v7 moved it to an internal entry. `useDocumentPreviewStore`
// and `DefaultPreview` are public in Studio 5, 6 and 7, so this component works on all three.
import { isValidElement, useEffect, useMemo, useState, type ReactNode } from "react";
import { DefaultPreview, useClient, useDocumentPreviewStore, type SchemaType } from "sanity";

type Snapshot = { title?: unknown; subtitle?: unknown; media?: unknown } | null;

/** The CDN URL of an image value (`{asset: {_ref}}` or an expanded asset with `url`), as a small square crop. */
function imageUrl(media: unknown, project: { projectId?: string; dataset?: string }, size: number): string | null {
  const asset = (media as { asset?: { _ref?: string; url?: string } } | null)?.asset;
  if (!asset) return null;
  const crop = `w=${size * 2}&h=${size * 2}&fit=crop&auto=format`;
  if (asset.url) return `${asset.url}?${crop}`;
  const m = asset._ref?.match(/^image-([a-zA-Z0-9]+)-(\d+x\d+)-([a-z0-9]+)$/);
  if (!m || !project.projectId || !project.dataset) return null;
  return `https://cdn.sanity.io/images/${project.projectId}/${project.dataset}/${m[1]}-${m[2]}.${m[3]}?${crop}`;
}

/** The snapshot's media as something `DefaultPreview` renders: a React element or component, or an `<img>` for an image value. */
function mediaNode(media: unknown, project: { projectId?: string; dataset?: string }): ReactNode | undefined {
  if (!media) return undefined;
  if (isValidElement(media) || typeof media === "function" || typeof media === "string") return media as ReactNode;
  // A schema type icon can be a memo or forwardRef component: an object with `$$typeof`.
  if (typeof media === "object" && "$$typeof" in (media as object)) return media as ReactNode;
  const url = imageUrl(media, project, 33);
  return url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : undefined;
}

const text = (v: unknown): string | undefined => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);

/** The default-layout preview of one document, kept up to date as the document changes. */
export function DocPreview({ id, schemaType }: { id: string; schemaType: SchemaType }) {
  const store = useDocumentPreviewStore();
  const client = useClient({ apiVersion: "2025-01-01" });
  const { projectId, dataset } = client.config();
  const [state, setState] = useState<{ snapshot: Snapshot; loading: boolean }>({ snapshot: null, loading: true });

  useEffect(() => {
    setState({ snapshot: null, loading: true });
    const sub = store.observeForPreview({ _id: id, _type: schemaType.name }, schemaType).subscribe((s) => setState({ snapshot: (s.snapshot ?? null) as Snapshot, loading: false }));
    return () => sub.unsubscribe();
  }, [store, id, schemaType]);

  const media = useMemo(() => mediaNode(state.snapshot?.media ?? schemaType.icon, { projectId, dataset }), [state.snapshot, schemaType, projectId, dataset]);
  return (
    <DefaultPreview
      isPlaceholder={state.loading}
      title={text(state.snapshot?.title) ?? (state.loading ? undefined : "Untitled")}
      subtitle={text(state.snapshot?.subtitle)}
      media={media}
      schemaType={schemaType}
    />
  );
}
