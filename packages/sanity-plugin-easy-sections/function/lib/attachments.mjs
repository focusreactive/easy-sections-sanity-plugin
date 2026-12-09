// Attachments of a request (the `attachments` field the Studio writes): images, documents, links and reference sections
// the editor picked next to the prompt. `resolveAttachments` reads them from the dataset and turns them into compact
// text that goes after the prompt in the model's user message. Caps keep the token cost bounded: at most LIMITS items
// of each kind, documents trimmed to DOCUMENT_CHARS and reference sections to SECTION_CHARS (about 15k tokens at most).

export const LIMITS = { image: 12, document: 6, link: 12, section: 3 }
export const DOCUMENT_CHARS = 4000
export const SECTION_CHARS = 10000
const MAX_REFS = 60

const KIND_WORD = { image: 'images', document: 'documents', link: 'links', section: 'reference sections' }

/** An asset id (`image-<hash>-<w>x<h>-<ext>`, `file-<hash>-<ext>`) as its CDN URL, without a request. */
export function assetFromId(id, { projectId, dataset }) {
  const img = /^image-([a-f0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/i.exec(id)
  if (img) return { url: `https://cdn.sanity.io/images/${projectId}/${dataset}/${img[1]}-${img[2]}x${img[3]}.${img[4]}`, width: Number(img[2]), height: Number(img[3]) }
  const file = /^file-([a-f0-9]+)-([a-z0-9]+)$/i.exec(id)
  if (file) return { url: `https://cdn.sanity.io/files/${projectId}/${dataset}/${file[1]}.${file[2]}` }
  return null
}

/** Portable Text blocks as plain text: headings with #, list items with -, links as [text](href). */
function blocksText(blocks) {
  return blocks
    .map((b) => {
      const links = Object.fromEntries((b.markDefs ?? []).filter((m) => m.href).map((m) => [m._key, m.href]))
      const text = (b.children ?? [])
        .map((c) => {
          const t = String(c.text ?? '')
          const href = (c.marks ?? []).map((m) => links[m]).find(Boolean)
          return href && t.trim() ? `[${t}](${href})` : t
        })
        .join('')
        .trim()
      if (!text) return ''
      const h = /^h([1-6])$/.exec(b.style ?? '')
      if (h) return `${'#'.repeat(Number(h[1]))} ${text}`
      if (b.listItem) return `${'  '.repeat(Math.max(0, (b.level ?? 1) - 1))}${b.listItem === 'number' ? '1.' : '-'} ${text}`
      return text
    })
    .filter(Boolean)
    .join('\n')
}

/** A document's content without system fields: images as URLs, references collected for a second pass. */
function compact(v, ctx) {
  if (v == null) return undefined
  if (typeof v === 'string') return v.trim() ? v : undefined
  if (typeof v !== 'object') return v
  if (Array.isArray(v)) {
    if (v.length && v.every((x) => x?._type === 'block')) return blocksText(v) || undefined
    const out = v.map((x) => (x?._type === 'block' ? blocksText([x]) || undefined : compact(x, ctx))).filter((x) => x !== undefined)
    return out.length ? out : undefined
  }
  if (typeof v.asset?._ref === 'string') {
    const a = assetFromId(v.asset._ref, ctx)
    if (!a) return undefined
    const rest = compact(Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'asset' && k !== 'crop' && k !== 'hotspot')), ctx)
    return { ...a, ...(rest && typeof rest === 'object' ? rest : {}) }
  }
  if (typeof v._ref === 'string') {
    const a = assetFromId(v._ref, ctx)
    if (a) return a
    if (ctx.refs.size < MAX_REFS) ctx.refs.add(v._ref)
    return { $ref: v._ref }
  }
  if (v._type === 'slug' && typeof v.current === 'string') return v.current
  const out = {}
  for (const [k, x] of Object.entries(v)) {
    if (k.startsWith('_')) continue
    const c = compact(x, ctx)
    if (c !== undefined) out[k] = c
  }
  return Object.keys(out).length ? out : undefined
}

/** Replaces `{ $ref }` placeholders with the referenced document's type, title and slug (one level, no content). */
function withRefs(v, refs) {
  if (Array.isArray(v)) return v.map((x) => withRefs(x, refs))
  if (!v || typeof v !== 'object') return v
  if (typeof v.$ref === 'string') {
    const r = refs.get(v.$ref)
    return r ? Object.fromEntries(Object.entries({ type: r._type, title: r.title, slug: r.slug }).filter(([, x]) => x != null)) : undefined
  }
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withRefs(x, refs)]).filter(([, x]) => x !== undefined))
}

/** Cuts text to `max` characters; HTML is cut after the last complete tag. */
function trim(text, max, html = false) {
  if (text.length <= max) return { text, trimmed: false }
  let cut = text.slice(0, max)
  if (html) cut = cut.slice(0, cut.lastIndexOf('>') + 1)
  return { text: `${cut}${html ? '\n<!-- trimmed -->' : ' …(trimmed)'}`, trimmed: true }
}

const meaningfulName = (name) => (name && !/^[a-f0-9]{20,}/i.test(name) ? name : null)

/**
 * The request's attachments as text for the model, notes for the editor (what was left out or trimmed) and the picked
 * images (url, width, height, mimeType). Requests without attachments give empty text and notes.
 */
export async function resolveAttachments(client, attachments) {
  const list = Array.isArray(attachments) ? attachments.filter((a) => a && LIMITS[a.kind] && typeof a.ref === 'string') : []
  const notes = []
  const of = (kind) => {
    const all = list.filter((a) => a.kind === kind)
    if (all.length > LIMITS[kind]) notes.push(`${all.length - LIMITS[kind]} ${KIND_WORD[kind]} over the limit of ${LIMITS[kind]} were left out.`)
    return all.slice(0, LIMITS[kind])
  }
  const [images, documents, links, sections] = ['image', 'document', 'link', 'section'].map(of)
  if (!images.length && !documents.length && !links.length && !sections.length) return { text: '', notes, images: [] }
  const { projectId, dataset } = client.config()
  const ids = [...images, ...documents, ...sections].map((a) => a.ref)
  const found = new Map((ids.length ? await client.fetch('*[_id in $ids]', { ids }) : []).map((d) => [d._id, d]))
  const missing = (a) => {
    notes.push(`Attachment not found, left out: ${a.title || a.ref} (deleted, or not published).`)
    return false
  }
  const parts = []

  const pickedImages = []
  for (const a of images) {
    const d = found.get(a.ref)
    if (!d?.url) { missing(a); continue }
    const width = d.metadata?.dimensions?.width
    const height = d.metadata?.dimensions?.height
    const alt = d.altText || d.description || d.title
    const name = meaningfulName(d.originalFilename)
    pickedImages.push({ url: d.url, width, height, mimeType: d.mimeType, alt })
    parts.push(`- ${d.url} (${width}×${height}${alt ? `; the site's alt: "${alt}"` : '; no alt: write one that fits the section'}${name ? `; file: ${name}` : ''})`)
  }
  const text = []
  if (parts.length) text.push(`Images to use (from the site's image library): use each one as a content image with its URL exactly as given, where it fits best by its size and what it shows.\n${parts.join('\n')}`)

  if (documents.length) {
    const ctx = { projectId, dataset, refs: new Set() }
    const compacted = documents.map((a) => [a, found.get(a.ref)]).filter(([a, d]) => d || missing(a)).map(([a, d]) => [a, d, compact(d, ctx)])
    const refIds = [...ctx.refs]
    const refs = new Map(
      (refIds.length ? await client.fetch('*[_id in $ids]{_id, _type, "title": coalesce(title, name, heading, label), "slug": slug.current}', { ids: refIds }) : []).map((r) => [r._id, r]),
    )
    const blocks = compacted.map(([a, d, c]) => {
      const t = trim(JSON.stringify(withRefs(c ?? {}, refs)), DOCUMENT_CHARS)
      if (t.trimmed) notes.push(`The document "${a.title || a.ref}" was trimmed to ${DOCUMENT_CHARS} characters.`)
      return `### ${a.title || d._id} (${d._type})\n${t.text}`
    })
    if (blocks.length) text.push(`Documents to build the section from (content from the site's CMS, as JSON): their texts, names, numbers, images and links are the section's copy and data. Use them instead of inventing copy; leave out what does not fit the section.\n\n${blocks.join('\n\n')}`)
  }

  if (links.length) {
    const lines = links.filter((a) => a.path || missing(a)).map((a) => `- ${a.path} — "${a.title}"`)
    if (lines.length) text.push(`Pages to link to: use each path as the href of the links and buttons that point to that page. Links that point to none of these keep href="#".\n${lines.join('\n')}`)
  }

  if (sections.length) {
    const blocks = sections
      .map((a) => [a, found.get(a.ref)])
      .filter(([a, d]) => d?.html || missing(a))
      .map(([a, d]) => {
        const t = trim(String(d.html), SECTION_CHARS, true)
        if (t.trimmed) notes.push(`The reference section "${a.title || a.ref}" was trimmed to ${SECTION_CHARS} characters.`)
        return `### ${d.name || a.title || d._id}\n${t.text}`
      })
    if (blocks.length) text.push(`Reference sections (existing sections of this site the new one should look like): follow their layout, card anatomy, spacing, type sizes and how they show images. Do not copy their copy, images or links unless the request says so.\n\n${blocks.join('\n\n')}`)
  }

  return { text: text.length ? `Attachments the editor picked for this section:\n\n${text.join('\n\n')}` : '', notes, images: pickedImages }
}
