import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function sanityToken() {
  if (process.env.SANITY_AUTH_TOKEN) return process.env.SANITY_AUTH_TOKEN
  const file = path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'), 'sanity', 'config.json')
  if (!fs.existsSync(file)) throw new Error('No Sanity token: log in with `npx sanity login` or set SANITY_AUTH_TOKEN')
  const token = JSON.parse(fs.readFileSync(file, 'utf8')).authToken
  if (!token) throw new Error('The Sanity CLI is not logged in: run `npx sanity login`')
  return token
}

export function args(argv = process.argv.slice(2)) {
  return Object.fromEntries(argv.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.length ? v.join('=') : true] }))
}
