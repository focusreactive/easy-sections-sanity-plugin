import fs from 'node:fs'
import path from 'node:path'
import { args } from './sanity-token.mjs'

const STEPS = ['probe', 'mode', 'design-system', 'function', 'studio', 'site', 'verify', 'report']
const [cmd] = process.argv.slice(2)
const a = args()
const root = path.resolve(a.root ?? '.')
const dir = path.join(root, '.easy-sections')
const file = path.join(dir, 'session.json')
const now = () => new Date().toISOString()
const load = () => JSON.parse(fs.readFileSync(file, 'utf8'))
const save = (s) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n'); return s }

if (cmd === 'init') {
  const s = save({ startedAt: now(), steps: Object.fromEntries(STEPS.map((k) => [k, { status: 'todo' }])), facts: {}, decisions: [], blockers: [] })
  console.log(file)
  process.exit(s ? 0 : 1)
}
const s = load()
if (cmd === 'start' || cmd === 'done' || cmd === 'skip') {
  if (!STEPS.includes(a.step)) throw new Error(`unknown step ${a.step}; steps: ${STEPS.join(', ')}`)
  const st = s.steps[a.step]
  if (cmd === 'start') Object.assign(st, { status: 'doing', startedAt: now() })
  else Object.assign(st, { status: cmd === 'done' ? 'done' : 'skipped', endedAt: now(), note: a.note ?? st.note })
} else if (cmd === 'fact') {
  s.facts[a.key] = a.value
} else if (cmd === 'decision') {
  s.decisions.push({ at: now(), what: a.what, why: a.why ?? '' })
} else if (cmd === 'blocker') {
  s.blockers.push({ at: now(), code: a.code, message: a.message })
} else if (cmd === 'clear-blockers') {
  s.blockers = []
} else if (cmd !== 'show') throw new Error('commands: init, start, done, skip, fact, decision, blocker, clear-blockers, show')
save(s)
console.log(JSON.stringify(cmd === 'show' ? s : { ok: true, step: a.step ?? null }, null, cmd === 'show' ? 2 : 0))
