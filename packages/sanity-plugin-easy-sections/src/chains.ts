// Version chains of generated sections: a refined version points to the version it was made from (`basedOn`), so the
// sections of one chain are the versions of one section. Pure functions, no Studio imports.

export type SectionMeta = { _id: string; name?: string; version?: number; basedOn?: { _ref: string }; _createdAt: string; _updatedAt: string };

export type Chain = {
  /** The first version (or the oldest one whose `basedOn` points to a missing document). */
  root: string;
  /** Oldest first. */
  versions: SectionMeta[];
  /** The newest version (by creation time). */
  latest: SectionMeta;
  /** The last change of any version. */
  updatedAt: string;
};

/** The root of `id`: walks `basedOn` up while the parent exists. */
export function rootOf(byId: Map<string, SectionMeta>, id: string): string {
  let cur = id;
  const seen = new Set([cur]);
  for (;;) {
    const parent = byId.get(cur)?.basedOn?._ref;
    if (!parent || !byId.has(parent) || seen.has(parent)) return cur;
    seen.add(parent);
    cur = parent;
  }
}

const byCreated = (a: SectionMeta, b: SectionMeta) => a._createdAt.localeCompare(b._createdAt) || (a.version ?? 1) - (b.version ?? 1);

/** Every chain, the most recently changed first. */
export function chainsOf(sections: SectionMeta[]): Chain[] {
  const byId = new Map(sections.map((s) => [s._id, s]));
  const groups = new Map<string, SectionMeta[]>();
  for (const s of sections) {
    const root = rootOf(byId, s._id);
    groups.set(root, [...(groups.get(root) ?? []), s]);
  }
  return [...groups.entries()]
    .map(([root, list]) => {
      const versions = [...list].sort(byCreated);
      return { root, versions, latest: versions[versions.length - 1]!, updatedAt: versions.map((v) => v._updatedAt).sort().pop()! };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The chain that holds `id`, or null. */
export function chainOf(sections: SectionMeta[], id: string): Chain | null {
  const byId = new Map(sections.map((s) => [s._id, s]));
  if (!byId.has(id)) return null;
  const root = rootOf(byId, id);
  return chainsOf(sections).find((c) => c.root === root) ?? null;
}
