# Probe

Read files and run read-only commands only. When a file cannot be read (a permission rule, a missing file), record the fact as `unknown` and say so; never guess a value such as a dataset name. Record each finding: `node <skill>/scripts/session-state.mjs fact --key=<k> --value=<v>`.

| Fact | How |
| --- | --- |
| `sanity.cli` | `npx @sanity/cli@8.37.1 --version` in the Studio app folder |
| `sanity.login` | `npx @sanity/cli@8.37.1 projects list` exits 0 (do not print the list if it shows other clients' projects; only whether the project id is there) |
| `sanity.projectId`, `sanity.dataset` | `sanity.config.*` / `sanity.cli.*`, and the env files they read (`NEXT_PUBLIC_SANITY_PROJECT_ID`, `SANITY_STUDIO_PROJECT_ID`, …). Record the file names, not token values |
| `stacks` | the project's stacks and their functions: `npx @sanity/cli@8.37.1 blueprints stacks --project-id <projectId> --json`, then `blueprints info --stack <stack id> --project-id <projectId> --json` for each. Record per function its name, its dataset and whether it is an Easy Sections function. It decides the Function's name and the instance (`references/function.md`, "Function name and instance") |
| `studio.path`, `studio.config` | embedded (`app/studio/[[...tool]]/page.tsx` or similar with `NextStudio`) or standalone package; the config file path |
| `studio.versions` | `sanity` and `@sanity/ui` versions as the Studio resolves them: in the Studio folder, `node -p "require(require.resolve('sanity/package.json', { paths: [process.cwd()] })).version"` (the same for `@sanity/ui`). In a monorepo the root `node_modules` can hold another app's version (a site on `sanity` 5 next to a Studio on 7) |
| `framework` | Next.js (App or Pages router), Astro, Nuxt, SvelteKit, Remix, other |
| `packageManager` | lockfile |
| `pageBuilder` | grep the schema for `type: 'array'` fields whose `of` lists many object types with section-like names; the document types that hold it; the field name |
| `sectionRegistry` | how the frontend maps `_type` to a component (a switch, a map object, a component registry) and where the page query projects the array |
| `sectionWrapper` | the component every section is wrapped in on the page (container width, vertical padding, theme attribute) |
| `styling` | the installed `tailwindcss` major in the site app (`node_modules/tailwindcss/package.json`) decides: 4 → `tailwind-v4`, 3 → `tailwind-v3`; no Tailwind → `other`. A `tailwind.config.*` file next to a v4 install is a leftover unless the CSS entry loads it with `@config`: do not call the site v3 because of it. Record the CSS entry's `@plugin` lines (for example `@tailwindcss/typography`, which gives the `prose` classes) |
| `cssEntry` | the CSS file the site imports globally (where an `@source` line goes) |
| `richText` | how section body text is edited and rendered: the block content type sections use (a shared type such as `blockContent`, or inline `block` arrays), its link annotation, the serializer (`@portabletext/react` components, or a function that returns an HTML string) and the class on the rich text container |
| `linkType` | the project's own link object, if sections use one (a shared type or field helper with a URL and a page reference), the GROQ fragment that reads it and the function that resolves it to an href; `none` when links are plain URL strings |
| `drafts` | how the site shows unpublished content: a draft mode route, the Presentation tool, a preview perspective; `none` when it shows published content only |
| `previousInstall` | parts a run of this skill left: `sanity-plugin-easy-sections` in the Studio's dependencies and config, `sanity-functions/easy-sections/`, the section type and the renderer from the templates, `.easy-sections/session.json`; `none` otherwise |
| `pageRoutes` | the document types that are pages of the site (they have a route) and how the route builds each one's path from the document: the slug field, a prefix (`/blog/<slug>`), a locale segment. Read the router (`app/[...slug]`, `app/blog/[slug]`), the page query and the Presentation `resolve` locations if any. Record as `type → GROQ path expression`, for example `page → slug.current`, `article → "/blog/" + slug.current` |
| `contentTypes` | the content document types a section could be built from (team members, testimonials, case studies, products, posts, events); leave out settings, navigation, header, footer, redirects, forms and other singletons |

Mode rule (record the reason with `decision`):

- page builder found + Tailwind → `fresh`
- otherwise → `incompatible`, with the missing piece named

`previousInstall` does not change the mode: the run is `fresh`, and each step checks and repairs what the earlier run
left (`SKILL.md`, "Mode").
