import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { compile } from 'tailwindcss'
import { schemaOf } from './lint-core.mjs'

const require = createRequire(import.meta.url)
const twDir = path.dirname(require.resolve('tailwindcss/package.json'))

export const SLOT_PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 1 1' preserveAspectRatio='none'%3E%3Crect width='1' height='1' fill='%23cfd3d8'/%3E%3C/svg%3E"

function candidatesOf(...docs) {
  const out = new Set()
  for (const html of docs) {
    for (const m of String(html ?? '').matchAll(/\bclass\s*=\s*(["'])([\s\S]*?)\1/g)) for (const c of m[2].split(/\s+/)) if (c) out.add(c)
  }
  return [...out]
}

export async function sectionCss(ds, html) {
  const compiler = await compile(`@import "tailwindcss";\n${ds.designCss}`, {
    base: twDir,
    async loadStylesheet(id, base) {
      const file = id === 'tailwindcss' ? path.join(twDir, 'index.css') : path.resolve(base, id.startsWith('tailwindcss/') ? path.join(twDir, id.slice(12)) : id)
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') }
    },
  })
  const css = compiler.build(candidatesOf(html, ds.shell ?? ds.wrapper))
  return `${ds.previewHead ?? ''}\n${css}`
}

export function sectionName(html, brief) {
  const heading = String(html).match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  return (heading || String(brief).split('\n')[0]).slice(0, 80)
}

export function shellOf(ds) {
  if (ds.shell) return ds.shell
  const section = String(ds.wrapper ?? '{{MARKUP}}').replaceAll('{{THEME}}', '@@THEME@@').replace('{{MARKUP}}', '<div data-rnd-html="true">@@SECTION@@</div>')
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<link rel="stylesheet" href="@@CSS@@"></head>\n<body data-theme="@@THEME@@">${section}</body></html>`
}

/**
 * The section's fields, as the bundled lint reads them from the marks, without `accepts` on a link field: the lint
 * fills it with the page types of another project, and nothing here reads it.
 */
export function fieldsSchema(html) {
  const plain = ({ accepts, ...field }) => (field.fields ? { ...field, fields: field.fields.map(plain) } : field)
  const schema = schemaOf(html)
  return { ...schema, fields: (schema.fields ?? []).map(plain) }
}

/** `basedOn` (optional): the section this one is a new version of; the result points to it and counts its version up. */
export async function targetDocument({ ds, html, brief, requestId, type, basedOn }) {
  return {
    _id: `generated-easy-${requestId}`,
    _type: type,
    name: sectionName(html, brief),
    html,
    version: basedOn ? (Number(basedOn.version) || 1) + 1 : 1,
    session: `easy-${requestId}`,
    ...(basedOn ? { basedOn: { _type: 'reference', _ref: basedOn._id, _weak: true } } : {}),
    schema: JSON.stringify(fieldsSchema(html)),
    css: await sectionCss(ds, html),
    shell: shellOf(ds),
  }
}
