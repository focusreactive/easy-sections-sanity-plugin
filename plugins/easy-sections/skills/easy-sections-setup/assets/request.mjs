import fs from 'node:fs'
import { args } from '../scripts/sanity-token.mjs'
import { sanityApi } from '../scripts/sanity-api.mjs'

const a = args()
if (!a.project || !a.dataset || !a.prompt) throw new Error('Usage: node request.mjs --project=<id> --dataset=<name> --prompt="…" [--instance=<name>] [--out=section.html] [--timeout=600]')
const api = sanityApi({ projectId: a.project, dataset: a.dataset })
const doc = { _type: 'easySectionRequest', brief: a.prompt, ...(a.instance ? { instance: a.instance } : {}) }
const created = await api.mutate([{ create: doc }])
const id = created.results[0].id
const t0 = Date.now()
console.log(`created ${id}`)
for (;;) {
  await new Promise((r) => setTimeout(r, 3000))
  const d = await api.query(`*[_id == $id][0]{status, error, notes, result, model, modelMs, lintErrors, usage, html}`, { id })
  if (d?.status === 'done' || d?.status === 'failed') {
    if (a.out && d.html) fs.writeFileSync(a.out, d.html + '\n')
    const { html, ...rest } = d
    console.log(JSON.stringify({ id, wallMs: Date.now() - t0, ...rest }))
    process.exit(d.status === 'done' ? 0 : 1)
  }
  if (!d?.status && Date.now() - t0 > 60000) {
    console.log(JSON.stringify({ id, error: 'No Function picked the request up in 60 s: check the Blueprint deploy, its filter (instance) and the dataset' }))
    process.exit(2)
  }
  if (Date.now() - t0 > Number(a.timeout ?? 600) * 1000) {
    console.log(JSON.stringify({ id, error: 'timeout' }))
    process.exit(3)
  }
}
