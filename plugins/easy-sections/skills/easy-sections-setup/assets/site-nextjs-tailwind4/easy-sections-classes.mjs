// Easy Sections: keeps the classes of the generated sections in the site's CSS.
// Tailwind makes CSS only for classes it finds in scanned files, and generated sections live in the dataset. This
// script reads the published generated sections and writes their class lists into one file that Tailwind scans.
// It runs before the build and before the dev server starts (the package script `easy-sections:classes`); run it
// again after a new section is generated. Commit the file it writes.
// Without the project id or dataset in the env, or when the query fails, it keeps the file it wrote last.
import fs from 'node:fs'
import path from 'node:path'

const projectId = process.env.__PROJECT_ID_ENV__
const dataset = process.env.__DATASET_ENV__
const token = process.env.__READ_TOKEN_ENV__
const out = path.resolve(process.argv[2] ?? '__OUTPUT_FILE__')

if (!projectId || !dataset) {
  console.warn('easy-sections-classes: no Sanity project or dataset in env; keeping the existing class file')
  process.exit(0)
}

const url = new URL(`https://${projectId}.api.sanity.io/v2025-01-01/data/query/${dataset}`)
url.searchParams.set('query', `*[_type == "__TARGET_TYPE__" && !(_id in path("drafts.**"))].html`)
const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
if (!res.ok) {
  console.warn(`easy-sections-classes: query failed with ${res.status}; keeping the existing class file`)
  process.exit(0)
}
const htmls = (await res.json()).result ?? []
const lists = new Set()
for (const html of htmls) for (const m of String(html).matchAll(/\bclass\s*=\s*(["'])([\s\S]*?)\1/g)) lists.add(m[2].trim())
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, [...lists].sort().map((c) => `<div class="${c}"></div>`).join('\n') + '\n')
console.log(`easy-sections-classes: ${htmls.length} sections, ${lists.size} class lists -> ${path.relative(process.cwd(), out)}`)
