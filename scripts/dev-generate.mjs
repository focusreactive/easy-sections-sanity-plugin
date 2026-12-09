// Dev tool: run the generation Function's code locally against a real dataset, read-only.
// It reads the design-system document and (for a refine run) the source section with a read token, calls
// `generateSection` and `targetDocument` directly, and writes the result into a local folder. Nothing is written to
// the dataset.
//
//   node scripts/dev-generate.mjs --project=<id> --dataset=<name> [--instance=<name>] \
//     --read-token-file=<env file with SANITY_API_READ_TOKEN> --key-file=<env file with OPENROUTER_API_KEY> \
//     --brief="…" [--based-on=<section id>] [--attachments='<JSON>'] [--no-vision] [--out=.dev/runs/<name>]
//   --attachments: the request's attachments as the Studio stores them, without _key/_type, for example
//     '[{"kind":"image","ref":"image-…"},{"kind":"document","ref":"<id>","title":"…"},
//       {"kind":"link","ref":"<page id>","title":"Product","path":"/product"},{"kind":"section","ref":"<section id>"}]'
//   node scripts/dev-generate.mjs ... --list   (lists the generated sections of the dataset)
//
// Run `npm install` in packages/sanity-plugin-easy-sections/function first. Secrets are read from the two files only
// and never printed.
import fs from 'node:fs'
import path from 'node:path'

const fn = path.resolve(import.meta.dirname, '../packages/sanity-plugin-easy-sections/function')
const { DESIGN_SYSTEM_ID, generateSection, marksOf } = await import(path.join(fn, 'generate.mjs'))
const { targetDocument } = await import(path.join(fn, 'lib/section-doc.mjs'))
const { resolveAttachments } = await import(path.join(fn, 'lib/attachments.mjs'))

const a = Object.fromEntries(process.argv.slice(2).map((s) => s.replace(/^--/, '').split(/=(.*)/s)).map(([k, v]) => [k, v ?? true]))
const need = (k) => a[k] || (console.error(`--${k} is required`), process.exit(1))

function readEnv(file, name) {
  const line = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(`${name}=`))
  const v = line?.slice(name.length + 1).trim().replace(/^(["'])(.*)\1$/, '$2')
  if (!v) throw new Error(`${name} is not set in ${file}`)
  return v
}

const token = readEnv(need('read-token-file'), 'SANITY_API_READ_TOKEN')
const query = async (groq, params = {}) => {
  const url = new URL(`https://${need('project')}.api.sanity.io/v2025-01-01/data/query/${need('dataset')}`)
  url.searchParams.set('query', groq)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(`$${k}`, JSON.stringify(v))
  url.searchParams.set('perspective', 'published')
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`query ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return (await res.json()).result
}

const type = a.type || 'generatedSection'
if (a.list) {
  const rows = await query(`*[_type == $type] | order(_updatedAt desc)[0...40]{_id, name, version, "chars": length(html)}`, { type })
  for (const r of rows) console.log(`${r._id}\tv${r.version ?? '-'}\t${r.chars ?? 0} chars\t${r.name ?? ''}`)
  process.exit(0)
}

const ds = await query(`*[_id == $id][0]`, { id: a.instance ? `${DESIGN_SYSTEM_ID}.${a.instance}` : DESIGN_SYSTEM_ID })
if (!ds) throw new Error('no design-system document')
const source = a['based-on'] ? await query(`*[_id == $id][0]`, { id: a['based-on'] }) : null
if (a['based-on'] && !source?.html) throw new Error(`no section ${a['based-on']} with HTML`)

const env = { ...process.env, OPENROUTER_API_KEY: readEnv(need('key-file'), 'OPENROUTER_API_KEY') }
const brief = need('brief')
const t0 = Date.now()
// The Function's own attachment resolution, on a read-only client with the two methods it uses.
const attachments = a.attachments ? JSON.parse(a.attachments).map((x, i) => ({ _key: `k${i}`, _type: 'easySectionAttachment', ...x })) : null
const att = await resolveAttachments({ fetch: query, config: () => ({ projectId: a.project, dataset: a.dataset }) }, attachments)
const r = await generateSection({ ds, brief: att.text ? `${brief}\n\n${att.text}` : brief, source: source?.html, images: a['no-vision'] ? [] : att.images, env, onProgress: (p) => console.error(`  ${p.phase}: ${p.errors} lint errors`) })
const requestId = `dev${Date.now()}`
const doc = await targetDocument({ ds, html: r.html, brief, requestId, type: source?._type || type, basedOn: source })

const out = path.resolve(a.out || `.dev/runs/${requestId}`)
fs.mkdirSync(out, { recursive: true })
if (source) fs.writeFileSync(path.join(out, 'old.html'), `${source.html}\n`)
fs.writeFileSync(path.join(out, 'new.html'), `${r.html}\n`)
if (att.text) fs.writeFileSync(path.join(out, 'attachments.txt'), `${att.text}\n`)
const { css, shell, html, ...docMeta } = doc
const marks = source ? { removed: [...marksOf(source.html)].filter((m) => !marksOf(r.html).has(m)), added: [...marksOf(r.html)].filter((m) => !marksOf(source.html).has(m)) } : undefined
const summary = { brief, basedOn: source?._id ?? null, wallMs: Date.now() - t0, modelMs: r.modelMs, model: r.model, cost: r.usage.cost, usage: r.usage, lint: { errors: r.lint.errors, warnings: r.lint.warnings }, rounds: r.rounds, notes: [...att.notes, ...r.notes], attachments: attachments ?? undefined, attachmentChars: att.text.length, marks, doc: docMeta }
fs.writeFileSync(path.join(out, 'run.json'), `${JSON.stringify({ ...summary, findings: r.lint.findings, retries: r.retries }, null, 2)}\n`)
console.log(JSON.stringify({ out: path.relative(process.cwd(), out), ...summary, doc: { _id: doc._id, version: doc.version, basedOn: doc.basedOn?._ref ?? null, name: doc.name } }, null, 2))
