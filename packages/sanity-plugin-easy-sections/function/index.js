import { documentEventHandler } from '@sanity/functions'
import { createClient } from '@sanity/client'
import { DESIGN_SYSTEM_ID, generateSection } from './generate.mjs'
import { resolveAttachments } from './lib/attachments.mjs'
import { checkDesignSystem, designSystemMessage } from './lib/design-system-check.mjs'
import { targetDocument } from './lib/section-doc.mjs'

export const handler = documentEventHandler(async ({ context, event }) => {
  const { _id, brief, variant, model, provider, instance, basedOn } = event.data
  const client = createClient({ ...context.clientOptions, apiVersion: '2025-01-01', useCdn: false })
  const t0 = Date.now()
  await client.patch(_id).set({ status: 'running', startedAt: new Date().toISOString() }).commit()
  try {
    if (!String(brief ?? '').trim()) throw new Error('The request has no prompt: write what the section should contain')
    const env = { ...process.env, ...(model ? { SECTION_MODEL: model } : {}), ...(provider ? { SECTION_MODEL_PROVIDER: provider } : {}) }
    const dsId = instance ? `${DESIGN_SYSTEM_ID}.${instance}` : DESIGN_SYSTEM_ID
    const ds = await client.getDocument(dsId)
    // The same checklist the Studio runs before Generate: a request made another way stops here with the same message.
    const gate = designSystemMessage(checkDesignSystem(ds))
    if (gate) throw new Error(ds ? gate : `${gate} (looked for ${dsId})`)
    // A refine request: `basedOn` is the section to change; the result is a new section document, the source stays as it is.
    const source = basedOn?._ref ? await client.getDocument(basedOn._ref) : null
    if (basedOn?._ref && !source?.html) throw new Error(`The section to change (${basedOn._ref}) is missing or has no HTML`)
    // Attachments picked next to the prompt; a Blueprint whose projection is older than this Function does not carry them.
    const attachments = event.data.attachments ?? (await client.fetch('*[_id == $id][0].attachments', { id: _id }))
    const att = await resolveAttachments(client, attachments)
    const r = await generateSection({ ds, brief: att.text ? `${brief}\n\n${att.text}` : brief, source: source?.html, images: env.SECTION_IMAGE_INPUT === 'false' ? [] : att.images, variant: variant || 'repair', env })
    const doc = await targetDocument({ ds, html: r.html, brief, requestId: _id.replace(/[^a-zA-Z0-9-]/g, ''), type: env.EASY_SECTIONS_TARGET_TYPE || source?._type || 'generatedSection', basedOn: source })
    await client.createOrReplace(doc)
    await client.patch(_id).set({
      status: 'done', html: r.html, notes: [...att.notes, ...r.notes].join('\n') || null, result: { _type: 'reference', _ref: doc._id, _weak: true },
      variant: r.variant, model: r.model, provider: r.provider,
      lintErrors: r.lint.errors, lintWarnings: r.lint.warnings, lint: JSON.stringify(r.lint.findings), rounds: JSON.stringify(r.rounds), retries: JSON.stringify(r.retries),
      usage: r.usage, modelMs: r.modelMs, totalMs: Date.now() - t0,
    }).commit()
    console.log('done', _id, doc._id, r.model, r.modelMs, r.lint.errors, r.usage.cost)
  } catch (err) {
    await client.patch(_id).set({ status: 'failed', error: String(err?.message ?? err).slice(0, 2000), totalMs: Date.now() - t0 }).commit()
    throw err
  }
})
