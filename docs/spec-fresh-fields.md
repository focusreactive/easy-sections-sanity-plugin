# Spec: one setup mode, editable fields on the page

Date: 2026-12-12. Source: `todo-setup-flow.md` (Oleg). This spec replaces its "Work" list.

## Goal

After the setup skill runs on a website repository, an editor in Sanity Studio:

1. generates a section from a prompt (in the page builder or in the Easy Sections tool);
2. places it on a page;
3. changes its texts, rich texts, images and links as regular fields of that page item;
4. sees the page render the section with those values, in the site's own wrapper and styles.

The article and the landing page promise step 3. Today the skill does not deliver it.

## Decisions

- **One mode.** There are no projects with their own generated-section integration. The skill has two outcomes:
  `fresh` (install everything) and `incompatible` (stop and say what is missing). Remove `integrated` everywhere:
  `SKILL.md` (description, first pass item 6, Mode, report shape), `references/probe.md` (`existingIntegration`, the
  mode rule), `references/studio.md`, `references/verify.md`, `references/report-template.md`, `README.md`.
  A repository where this skill already installed Easy Sections is a re-run: the skill checks and repairs that
  install (`function.md`, "Update an existing install", stays). That is not a mode.
- **Templates, not new plugin exports.** The fields input, the value types, the renderer and the fill helper are
  templates in `assets/` that the agent copies and adapts, like `GenerateSectionField.tsx` today. The npm package
  does not change, so no new release is needed for this work. Change the package only if a template cannot work
  without it, and say why in the commit.
- **Reference implementation**: the Acme demo site, `/projects/focus-reactive/rnd-workspace/projects/acme-site/apps/sanity/`
  (paths in `todo-setup-flow.md`, "Reference implementation"). Take the behaviour, not the code size: the templates
  must be small enough for an agent to adapt to an unknown project. Leave out Acme-only parts: `data-doc` bound
  cards, presets, Acme's link schema, `commonFields`, the preview at four widths inside the page form.

## What a fresh install adds to the project

### Studio

1. **The page-builder section type** (for example `section.easy`; named the way the project names sections):
   - `section`: required reference to the target type, with the prompt box (`GenerateSectionField`) while empty and
     "Open in Easy Sections" when set (exists today).
   - `values`: array of value objects, one per named field of the picked section that the editor changed or that the
     input pre-filled. Each value: `name` (the field's name; inside a group `group[2].title`), `kind`
     (`text` | `richtext` | `image` | `link`) and the value of its kind: string, Portable Text (the project's block
     content type if it has one, else a minimal block array), Sanity image with `alt`, link object.
   - Link object: `{ kind: "url" | "page", url?, page? (reference to the page types from the probe's pageRoutes) }`.
     If the project has its own link type, map to it instead, and say so in the report.
   - Preview of the item in the page builder list: the section's name (and version).
2. **The fields input** on `values`: reads the picked section's `schema` (JSON written by the Function:
   `{ version: 1, fields: [{ name, kind, required?, ... } | { name, kind: "group", count, fields: [...] }] }`), shows one
   input per field in the section's order (groups as "Card 1 / Card 2 …" blocks), each with the generated value
   (read from the section's `html`) as the start value, and a way back to the generated value. A field not in the
   current schema is not shown; its stored value stays and is ignored by the renderer.
3. **Validation**: a field marked `data-required` cannot be emptied (a validation error on the item).
4. The target document type stays as the plugin defines it (`defineTargetType: true`).

### Site (Next.js App Router + Tailwind v4 template; Astro adapts it)

1. **Query**: the section item projects the referenced section's `html`, `schema`, `_id`, `version`, and its
   `values` with images resolved to URLs (with width/height when available) and page links resolved to paths (from
   pageRoutes).
2. **Fill helper** (pure TypeScript, no DOM, no React; works in a server component and in Astro): takes the HTML and
   the values, and returns the HTML with each named element's content or attribute replaced: text → text content
   (escaped); image → `src`, `alt` (and `srcset` removed or rebuilt); link → `href`; rich text → inner HTML of the
   container. Group values by item index. A field without a value keeps the generated content. Unknown names are
   ignored. Use a real HTML parser (the project's, or `parse5`/`htmlparser2` as a small dependency), not regex.
3. **Rich text** goes through the site's own Portable Text serializer, so it gets the same markup and classes as
   other rich texts on the site; the output must work as an HTML string (for example `@portabletext/to-html` with the
   site's block classes, or the project's existing serializer when it can render to a string). The skill decides per
   project and records the choice.
4. **Renderer**: the project's own section wrapper (as today) + the filled HTML.
5. **Classes**: the existing `easy-sections-classes.mjs` step stays.
6. Typegen and schema extraction: rerun if the project has them.

### Versions

A new version keeps its field names (the Function's rule), so `values` stay valid after **Apply** (Apply changes only
the reference; same `_key`, `values` untouched). A field dropped by the new version: its value is ignored, not
deleted.

## Skill text to change

- `references/site-fresh.md`: replace the v0 note with the steps for `values`, the fields input, validation, the fill
  helper, rich text and links; what to adapt for a project's own link type and serializer; which parts Astro adapts.
- `references/studio.md`: register the fields input on `values` next to the prompt box; remove the `integrated`
  branches.
- `references/verify.md`: on the test page, change one text field, one image and one link in the page item, check
  the page (draft/preview) shows them; empty a required field and see the validation error; then Apply a new version
  and check the values are still shown.
- `references/report-template.md`, `SKILL.md` report shape: one mode line (`fresh` | `incompatible`), a line for the
  editable fields.
- `README.md` Status, `todo.md`: remove the "fresh installs render as generated" lines and the matching todo item.
  Delete `todo-setup-flow.md` when this spec is done.

## Acceptance

The orchestrator runs the skill from a clean Claude Code session on `rnd-workspace/projects/acme-init` (a Next.js 16 +
Sanity 5 + Tailwind 4 site that has never had generated sections; dataset `0j869dby/acme-init`; reset after each run).
Done when **two runs in a row** pass all of these without manual fixes:

1. The skill finishes without asking questions beyond the hard stops (they are answered up front in the prompt).
2. Typecheck of the Studio app passes; the site and Studio start.
3. Generate from the page-builder prompt box works; the section renders on the page in the site's styles.
4. In the page item, the fields input lists the section's fields with the generated values; editing a text, a rich
   text, an image and a link changes the rendered page; a page link renders the page's path.
5. Emptying a required field shows a validation error.
6. Refine in the tool + Apply keeps the values on the page.
7. The report is correct and says `fresh`.

## Rules for the implementer

- Work in `rnd-workspace/packages/Sanity-plugin` on branch `feat/fresh-fields` (from `main`). Commit in small steps.
  No push, no npm publish, no PR.
- Do not write to `rnd-workspace/projects/acme-init` or its dataset: the orchestrator owns it. To compile-check
  templates you may use a throwaway `git worktree` of acme-init (`git -C <acme-init> worktree add <your scratch> initial-state`)
  with `pnpm install`; no Sanity writes from it; remove the worktree when done.
- Other Sanity projects and datasets are out of bounds, except read-only queries to `0j869dby/production` (the
  reference data).
- When a step is ready for a test run, report: the commit hash and what changed. Fix reports from the test runs
  arrive as messages; answer each with the fix commit.
