import { createAnthropic } from '@ai-sdk/anthropic'
import { createOpenAI } from '@ai-sdk/openai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { generateText, stepCountIs, tool } from 'ai'
import { z } from 'zod'
import { makeLinter } from './lib/lint.mjs'

export const DESIGN_SYSTEM_ID = 'easySections.designSystem'

const CONTRACT = `You build one new section for the website described below, as static HTML. It must look as if the site's own designers made it and sit well next to the site's existing sections.

Output contract:
- Only the inside of the section: the site's wrapper (given below) already sets the container width, vertical padding and theme. No <section>, no page container, no section padding of your own.
- Static markup: no <script>, no <style>, no style attributes, no interactive widgets.
- Classes only from the site's design system below. No class names of your own. No arbitrary values in brackets unless the site's own code uses that exact class.
- Images: use exactly the image URLs the request gives, each as the src of an <img> with a real alt. When the request names an image without a URL, pick one from the image list by what it shows. If nothing fits, write <img data-image="name" data-slot data-aspect="W:H" alt="…"> instead.
- Links and buttons: <a href="#" data-link="name">, styled like the site's own buttons and links; when the request gives the page a link points to, its path goes in href instead of #. A label that varies goes in <span data-text="name-label"> inside it.
- Marks for the editor: data-text="name" on each plain text element; data-richtext="name" with the rich text class on body text containers (<p>, <ul>, <ol> inside); data-image="name" on content images; data-link="name" on every <a>; data-group="name" on each repeated item (the same mark names inside every item; groups never nest); data-required on fields the section cannot do without. Names are short kebab-case and unique in the section (or in one item). Fixed text such as step numbers stays unmarked.
- Copy: write all copy in the copy language given below; use the request's own text for the elements it gives (translated into the copy language when the request is written in another language, unless the request asks for its own language); for elements it names without text, write short realistic copy.
- Match the examples' details: spacing, type sizes, borders, card anatomy, guide lines, how images are shown.

If the request asks for behaviour static HTML cannot do (a carousel, tabs, a form, a video player), build the closest static version and say so in one line after the HTML, starting with NOTE:.

Answer with the HTML only (plus that one NOTE line when needed): no explanation, no code fence.`

const EDIT_INTRO = `You change one existing section of the website described below. The request gives the section's current HTML and what to change. The result replaces nothing: it becomes a new version of the section, so it must still look as if the site's own designers made it.

Edit rules:
- Change only what the request asks. Keep everything else exactly as it is: the structure, the classes, the copy, the images, the links and the marks.
- Keep every existing mark name (data-text, data-richtext, data-image, data-link, data-group): pages store their content under those names. Remove a mark only together with an element the request asks to remove. A new element gets a new name that is unique in the section (or in its item).
- Keep the image src and alt values unless the request asks for other images.
- The output contract below applies to everything you add or change.`

/** The mark names of a section, as "kind:name" (for example "text:heading"), to compare two versions. */
export function marksOf(html) {
  const out = new Set()
  for (const m of String(html ?? '').matchAll(/\sdata-(text|richtext|image|link|group)\s*=\s*(["'])([^"']*)\2/g)) out.add(`${m[1]}:${m[3]}`)
  return out
}

export const retryLog = []

async function patientFetch(url, init) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init)
    if (res.status !== 402 && res.status !== 429 && res.status < 500) return res
    if (attempt >= 4) return res
    const body = await res.clone().text()
    retryLog.push({ status: res.status, attempt, message: body.slice(0, 160) })
    await new Promise((r) => setTimeout(r, 6000 * (attempt + 1)))
  }
}

const DEFAULT_MODEL = { openrouter: 'anthropic/claude-opus-5.5', anthropic: 'claude-opus-5-5' }

function modelFor(env) {
  const provider = env.SECTION_MODEL_PROVIDER || 'openrouter'
  const id = env.SECTION_MODEL || DEFAULT_MODEL[provider]
  if (!id) throw new Error(`SECTION_MODEL is required for SECTION_MODEL_PROVIDER ${provider}`)
  if (provider === 'openrouter') {
    const openrouter = createOpenRouter({ apiKey: env.OPENROUTER_API_KEY, fetch: patientFetch })
    const settings = { usage: { include: true } }
    if (id.startsWith('anthropic/')) settings.cache_control = { type: 'ephemeral' }
    return { model: openrouter.chat(id, settings), provider, id }
  }
  if (provider === 'anthropic') return { model: createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(id), provider, id }
  if (provider === 'openai') return { model: createOpenAI({ apiKey: env.OPENAI_API_KEY })(id), provider, id }
  throw new Error(`unknown SECTION_MODEL_PROVIDER ${provider}`)
}

function systemPrompt(ds, variant, edit) {
  const examples = (ds.examples ?? []).map((e, i) => `### Example ${i + 1}: ${e.title}\n${e.html}`).join('\n\n')
  const images = (ds.images ?? []).map((im) => `- ${im.url} (${im.width}x${im.height}) ${im.alt || im.name}`).join('\n')
  const read = edit ? 'Read a component only when the change needs a pattern the current section does not have.' : 'Read the one to three components closest to the request before writing.'
  const tools = variant === 'doc' ? '' : `\n\n## Tools\nYou can list, read and grep the site's source files (section components, UI primitives) and lint a draft. ${read} Run lint_section on your draft and fix every error before you answer.`
  const contract = edit ? `${EDIT_INTRO}\n\n${CONTRACT.replace(/^You build one new section[^\n]*\n\n/, '')}` : CONTRACT
  return `${contract}${tools}

## The site
${JSON.stringify(ds.project)}

## The section wrapper (given; do not repeat it)
${ds.wrapper}
Themes: ${(ds.themes ?? []).join(', ') || 'none'}. Rich text class: ${ds.richTextClass ?? 'none'}. Copy language: ${ds.copyLanguage ?? "the request's language"}.

## Design rules
${ds.rules}

## The design system's CSS (theme tokens and custom utilities)
${ds.designCss}

## Sections of this site, as static HTML
${examples}

## Images available
${images}`
}

function splitNote(text) {
  const lines = String(text).trim().split('\n')
  const notes = lines.filter((l) => /^\s*NOTE:/i.test(l)).map((l) => l.replace(/^\s*NOTE:\s*/i, '').trim())
  return { body: lines.filter((l) => !/^\s*NOTE:/i.test(l)).join('\n'), notes }
}

function cleanHtml(text) {
  const t = splitNote(text).body.trim()
  const fence = t.match(/```(?:html)?\s*([\s\S]*?)```/i)
  const body = fence ? fence[1] : t
  const start = body.search(/<[a-z]/i)
  return (start > 0 ? body.slice(start) : body).trim()
}

function toolsFor(ds, lint) {
  const files = ds.files ?? []
  return {
    list_files: tool({ description: "List the site's source files available to read.", inputSchema: z.object({}), execute: async () => files.map((f) => `${f.path} (${f.text.length} chars)`).join('\n') }),
    read_file: tool({ description: 'Read one source file by its path.', inputSchema: z.object({ path: z.string() }), execute: async ({ path }) => files.find((f) => f.path === path)?.text ?? `no file ${path}; use list_files` }),
    grep: tool({
      description: 'Search the source files for a regular expression; returns matching lines with file paths.',
      inputSchema: z.object({ pattern: z.string() }),
      execute: async ({ pattern }) => {
        let re
        try { re = new RegExp(pattern, 'i') } catch { return 'invalid pattern' }
        const out = []
        for (const f of files) f.text.split('\n').forEach((l, i) => { if (re.test(l) && out.length < 60) out.push(`${f.path}:${i + 1}: ${l.trim().slice(0, 200)}`) })
        return out.join('\n') || 'no match'
      },
    }),
    lint_section: tool({ description: 'Lint a draft section HTML against the design system and the output contract. Returns errors and warnings.', inputSchema: z.object({ html: z.string() }), execute: async ({ html }) => JSON.stringify(lint(cleanHtml(html))) }),
  }
}

function addUsage(acc, r) {
  const u = r.totalUsage ?? r.usage ?? {}
  acc.input += u.inputTokens ?? 0
  acc.output += u.outputTokens ?? 0
  acc.cacheRead += u.inputTokenDetails?.cacheReadTokens ?? u.cachedInputTokens ?? 0
  acc.cacheWrite += u.inputTokenDetails?.cacheWriteTokens ?? 0
  for (const s of r.steps ?? [r]) acc.cost += Number(s.providerMetadata?.openrouter?.usage?.cost ?? 0)
  acc.steps += (r.steps ?? [r]).length
  return acc
}

/**
 * `source` (optional): the HTML of an existing section to change; the result is its new version (edit mode).
 * `images` (optional): picked images ({ url, mimeType }) the model also sees, so it places them and writes their alt by
 * what they show. SVGs are left out (models take raster images only).
 */
export async function generateSection({ ds, brief, source, images = [], variant = 'repair', env = process.env, onProgress = () => {} }) {
  retryLog.length = 0
  const { model, provider, id } = modelFor(env)
  const lint = await makeLinter(ds)
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, steps: 0 }
  const t0 = Date.now()
  const edit = Boolean(source)
  const system = systemPrompt(ds, variant, edit)
  const content = edit
    ? `The section's current HTML:\n\n${source}\n\nWhat to change:\n\n${brief}\n\nWrite the whole changed HTML of the section.`
    : `The request:\n\n${brief}\n\nWrite the section's HTML.`
  const seen = images.filter((im) => im?.url && im.mimeType !== 'image/svg+xml').slice(0, 12)
  const messages = [{
    role: 'user',
    content: seen.length
      ? [{ type: 'text', text: `${content}\n\nThe picked images follow, in the order of the image list.` }, ...seen.map((im) => ({ type: 'image', image: new URL(`${im.url}?w=1024&fit=max&fm=jpg`), mediaType: 'image/jpeg' }))]
      : content,
  }]
  const opts = { model, system, maxOutputTokens: 12000, temperature: 0.3 }
  const first = variant === 'doc'
    ? await generateText({ ...opts, messages })
    : await generateText({ ...opts, messages, tools: toolsFor(ds, lint), stopWhen: stepCountIs(10) })
  addUsage(usage, first)
  let html = cleanHtml(first.text)
  const notes = splitNote(first.text).notes
  let result = lint(html)
  const rounds = [{ phase: 'first', errors: result.errors, warnings: result.warnings, steps: (first.steps ?? []).length, toolCalls: (first.steps ?? []).flatMap((s) => (s.toolCalls ?? []).map((c) => c.toolName)) }]
  onProgress({ phase: 'first', errors: result.errors })
  if (variant === 'repair' && result.errors > 0) {
    const findings = result.findings.filter((f) => f.severity === 'error').map((f) => `- ${f.rule}: ${f.detail}`).join('\n')
    const repair = await generateText({
      ...opts,
      messages: [...messages, ...first.response.messages, { role: 'user', content: `The lint found these errors in your section:\n${findings}\n\nFix every one of them without changing anything else, and answer with the whole corrected HTML only.` }],
    })
    addUsage(usage, repair)
    const fixed = cleanHtml(repair.text)
    const after = lint(fixed)
    rounds.push({ phase: 'repair', errors: after.errors, warnings: after.warnings })
    if (after.errors <= result.errors) { html = fixed; result = after }
  }
  if (edit) {
    const now = marksOf(html)
    const removed = [...marksOf(source)].filter((m) => !now.has(m))
    if (removed.length) notes.push(`Fields removed in this version (page content stored under them is no longer shown): ${removed.join(', ')}`)
  }
  return { html, lint: result, rounds, usage: { ...usage, cost: Math.round(usage.cost * 1e5) / 1e5 }, model: id, provider, variant, modelMs: Date.now() - t0, retries: [...retryLog], notes }
}
