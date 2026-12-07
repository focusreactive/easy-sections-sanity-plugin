import { sanityToken } from './sanity-token.mjs'

export function sanityApi({ projectId, dataset, token = sanityToken() }) {
  if (!projectId || !dataset) throw new Error('projectId and dataset are required')
  const base = `https://${projectId}.api.sanity.io/v2025-01-01`
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  return {
    async query(groq, params = {}) {
      const url = new URL(`${base}/data/query/${dataset}`)
      url.searchParams.set('query', groq)
      for (const [k, v] of Object.entries(params)) url.searchParams.set(`$${k}`, JSON.stringify(v))
      const r = await fetch(url, { headers })
      if (!r.ok) throw new Error(`query ${r.status}: ${(await r.text()).slice(0, 300)}`)
      return (await r.json()).result
    },
    async mutate(mutations) {
      const r = await fetch(`${base}/data/mutate/${dataset}?returnIds=true`, { method: 'POST', headers, body: JSON.stringify({ mutations }) })
      if (!r.ok) throw new Error(`mutate ${r.status}: ${(await r.text()).slice(0, 300)}`)
      return r.json()
    },
  }
}
