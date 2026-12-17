// The tool's live data: the generated sections (light fields), the requests and the design system's themes. Each hook
// listens to its type and refetches after a change.

import { useEffect, useState } from "react";
import { useClient } from "sanity";

import type { EasySectionAttachment } from "./attachments";
import type { SectionMeta } from "./chains";
import { checkDesignSystem, DESIGN_SYSTEM_CHECK_PROJECTION, type DesignSystemCheck, type DesignSystemCheckInput } from "./design-system-check";
import { DESIGN_SYSTEM_ID, REQUEST_TYPE } from "./schema";

export type Request = {
  _id: string;
  _createdAt: string;
  brief?: string;
  status?: "queued" | "running" | "done" | "failed";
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

export type SectionFull = SectionMeta & { html?: string; css?: string; shell?: string };

/** A request without a status after this long was not picked up; one running longer has died with its Function. */
export const STALE_MS = 25 * 60_000;
export const isActive = (r: Request) => (!r.status || r.status === "queued" || r.status === "running") && Date.now() - Date.parse(r._createdAt) < STALE_MS;

function useLive<T>(apiVersion: string, query: string, params: Record<string, unknown>, listenType: string, initial: T): [T, boolean] {
  const client = useClient({ apiVersion });
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const key = JSON.stringify(params);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      client.fetch<T>(query, JSON.parse(key), { perspective: "raw" }).then((v) => {
        if (!live) return;
        setValue(v);
        setLoaded(true);
      });
    void load();
    const sub = client.listen(`*[_type == $type]`, { type: listenType }, { visibility: "query", includeResult: false }).subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 300);
    });
    return () => {
      live = false;
      clearTimeout(timer);
      sub.unsubscribe();
    };
  }, [client, query, key, listenType]);
  return [value, loaded];
}

/** Every published generated section, light fields only. */
export function useSections(apiVersion: string, targetType: string) {
  return useLive<SectionMeta[]>(apiVersion, `*[_type == $type && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{_id, name, version, basedOn, _createdAt, _updatedAt}`, { type: targetType }, targetType, []);
}

/** The latest requests of this install (instance), newest first. */
export function useRequests(apiVersion: string, instance?: string) {
  return useLive<Request[]>(
    apiVersion,
    `*[_type == $type && !(_id in path("drafts.**")) && select(defined($instance) => instance == $instance, !defined(instance))] | order(_createdAt desc)[0...300]{_id, _createdAt, brief, status, error, notes, model, modelMs, lintErrors, usage, result, basedOn, attachments}`,
    { type: REQUEST_TYPE, instance: instance ?? null },
    REQUEST_TYPE,
    [],
  );
}

/** The design system's themes (`light`, `dark` when it names none) and the gate: whether generation can start. */
export function useDesignSystem(apiVersion: string, instance?: string) {
  const client = useClient({ apiVersion });
  const [ds, setDs] = useState<{ state: "checking" | DesignSystemCheck["status"]; themes: string[]; check: DesignSystemCheck | null }>({
    state: "checking",
    themes: ["light", "dark"],
    check: null,
  });
  useEffect(() => {
    let live = true;
    const id = instance ? `${DESIGN_SYSTEM_ID}.${instance}` : DESIGN_SYSTEM_ID;
    const load = () =>
      client.fetch<(DesignSystemCheckInput & { themes?: string[] }) | null>(`*[_id == $id][0]{themes, ...${DESIGN_SYSTEM_CHECK_PROJECTION}}`, { id }).then((d) => {
        if (!live) return;
        const check = checkDesignSystem(d);
        setDs({ state: check.status, themes: d?.themes?.length ? d.themes : ["light", "dark"], check });
      });
    void load();
    // The setup writes the document while the Studio may be open: check again when it changes.
    const sub = client.listen(`*[_id == $id]`, { id }, { visibility: "query", events: ["mutation"] }).subscribe(() => void load());
    return () => {
      live = false;
      sub.unsubscribe();
    };
  }, [client, instance]);
  return ds;
}

/** One section with its preview fields; null while loading or when missing. */
export function useSection(apiVersion: string, id: string | null) {
  const client = useClient({ apiVersion });
  const [doc, setDoc] = useState<SectionFull | null>(null);
  useEffect(() => {
    setDoc(null);
    if (!id) return;
    let live = true;
    client.fetch<SectionFull | null>(`*[_id == $id][0]{_id, name, version, basedOn, _createdAt, _updatedAt, html, css, shell}`, { id }).then((d) => live && setDoc(d));
    return () => {
      live = false;
    };
  }, [client, id]);
  return doc;
}

export const seconds = (ms?: number) => (typeof ms === "number" ? `${Math.round(ms / 1000)} s` : "");
export const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");
