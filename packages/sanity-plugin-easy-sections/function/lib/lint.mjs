import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { __unstable__loadDesignSystem } from 'tailwindcss'
import { isError, lintMarkup, lintMarks } from './lint-core.mjs'
import { lintSvg } from './lint-svg.mjs'

const require = createRequire(import.meta.url)
const twDir = path.dirname(require.resolve('tailwindcss/package.json'))

function themeVarsOf(css) {
  const vars = new Set()
  for (const block of css.matchAll(/@theme\b[^{]*\{([\s\S]*?)\n\}/g)) for (const m of block[1].matchAll(/--([a-z0-9-]+)\s*:/gi)) vars.add(m[1])
  return vars
}

function classSelectorsOf(css) {
  return new Set([...css.matchAll(/(?<![\w-])\.([a-z][a-z0-9_-]*)/gi)].map((m) => m[1]))
}

// A class can start with a digit or `@` when it has a variant: `2xl:text-[72px]`, `@lg:mt-[3px]`.
function sourceTokens(files) {
  const out = new Map()
  for (const f of files) {
    for (const t of f.text.split(/[\s"'`{}(),;<>=]+/)) if (/^[a-z0-9@!-]/.test(t) && !out.has(t)) out.set(t, f.path)
    for (const t of f.text.split(/[\s"'`]+/)) if (/^[a-z0-9@!\[-]/.test(t) && t.includes('[') && /[\])]$/.test(t) && !out.has(t)) out.set(t, f.path)
  }
  return out
}

const isArbitrary = (c) => /\[[^\]]+\]|\([^)]*\)/.test(c)

export async function makeLinter(ds) {
  const css = `@import "tailwindcss";\n${ds.designCss}`
  const system = await __unstable__loadDesignSystem(css, {
    base: twDir,
    async loadStylesheet(id, base) {
      const file = id === 'tailwindcss' ? path.join(twDir, 'index.css') : path.resolve(base, id.startsWith('tailwindcss/') ? path.join(twDir, id.slice(12)) : id)
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') }
    },
  })
  const cache = new Map()
  const projectSourceTokens = sourceTokens(ds.files ?? [])
  const ctx = {
    tailwind: true,
    candidateCss(candidates) {
      const missing = candidates.filter((c) => !cache.has(c))
      if (missing.length) system.candidatesToCss(missing).forEach((r, i) => cache.set(missing[i], r))
      return candidates.map((c) => cache.get(c) ?? null)
    },
    projectThemeVars: themeVarsOf(ds.designCss),
    intentional: new Set([...projectSourceTokens.keys()].filter(isArbitrary)),
    poolUrls: new Set((ds.images ?? []).map((i) => i.url)),
    imagePrefixes: ['https://cdn.sanity.io/images/', '/'],
    plainClasses: classSelectorsOf(ds.designCss),
    runtimeClassPrefixes: [],
    projectSourceTokens,
  }
  return function lint(html) {
    const findings = [...lintMarkup(html, ctx, 'generated'), ...lintMarks(html, { richTextClass: ds.richTextClass ?? undefined }), ...lintSvg(html)]
    const errors = findings.filter(isError)
    return { errors: errors.length, warnings: findings.length - errors.length, findings: findings.map((f) => ({ rule: f.rule, severity: isError(f) ? 'error' : 'warning', detail: f.detail })) }
  }
}
