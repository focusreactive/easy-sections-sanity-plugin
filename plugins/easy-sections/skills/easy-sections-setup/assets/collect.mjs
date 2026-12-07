import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { args } from '../scripts/sanity-token.mjs'
import { sanityApi } from '../scripts/sanity-api.mjs'

const a = args()
if (!a.project || !a.dataset) throw new Error('Usage: node collect.mjs --project=<id> --dataset=<name> [--instance=<name>] [--root=.] [--extract=out/easy-sections/extract.json] [--dry]')
const root = path.resolve(a.root ?? '.')
const x = JSON.parse(fs.readFileSync(path.resolve(root, a.extract ?? 'out/easy-sections/extract.json'), 'utf8'))
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
for (const key of ['cssEntries', 'files', 'rules', 'examples', 'wrapper']) if (!x[key] || (Array.isArray(x[key]) && !x[key].length)) throw new Error(`extract.json has no ${key}`)
const missing = [...x.cssEntries, ...x.files].filter((rel) => !fs.existsSync(path.join(root, rel)))
if (missing.length) console.error(`skipped missing paths: ${missing.join(', ')}`)

const designCss = x.cssEntries
  .filter((rel) => fs.existsSync(path.join(root, rel)))
  .map((rel) => `/* ${rel} */\n` + read(rel).split('\n').filter((l) => !/^\s*@(import|plugin|source|reference)\b/.test(l)).join('\n'))
  .join('\n\n')
const SECRET = /(^|\/)\.env|lock|\.pem$|\.key$/i
const files = x.files
  .filter((rel) => !SECRET.test(rel) && fs.existsSync(path.join(root, rel)))
  .map((rel) => ({ _key: rel.replace(/[^a-z0-9]/gi, '_').slice(-60), path: rel, text: read(rel) }))

const api = sanityApi({ projectId: a.project, dataset: a.dataset })
const images = await api.query(`*[_type == "sanity.imageAsset" && count(*[references(^._id)]) > 0] | order(_updatedAt desc)[0...40]{ url, "w": metadata.dimensions.width, "h": metadata.dimensions.height, "name": originalFilename, altText, description }`)
let commit = ''
try {
  commit = execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
} catch {}

const doc = {
  _id: a.instance ? `easySections.designSystem.${a.instance}` : 'easySections.designSystem',
  _type: 'sectionDesignSystem',
  project: x.project,
  themes: x.themes ?? [],
  richTextClass: x.richTextClass ?? null,
  wrapper: x.wrapper,
  ...(x.shell ? { shell: x.shell } : {}),
  ...(x.fontFaces ? { previewHead: x.fontFaces } : {}),
  ...(x.copyLanguage ? { copyLanguage: x.copyLanguage } : {}),
  rules: x.rules,
  designCss,
  examples: x.examples.map((e, i) => ({ _key: `e${i}`, title: e.title, basedOn: e.basedOn ?? '', html: e.html })),
  files,
  images: images.map((im, i) => ({ _key: `i${i}`, url: im.url, width: im.w, height: im.h, name: im.name ?? '', alt: im.altText ?? im.description ?? '' })),
  source: { repository: path.basename(root), commit, extractedAt: new Date().toISOString(), extractor: 'easy-sections-setup 0.1' },
}
const sizes = Object.fromEntries(Object.entries(doc).map(([k, v]) => [k, JSON.stringify(v).length]))
console.log(JSON.stringify({ files: files.length, images: images.length, examples: doc.examples.length, sizes, total: JSON.stringify(doc).length }))
if (!a.dry) {
  await api.mutate([{ createOrReplace: doc }])
  console.log(`written ${doc._id} to ${a.project}/${a.dataset}`)
}
