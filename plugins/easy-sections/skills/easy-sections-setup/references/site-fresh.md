# Site side (fresh mode)

Three pieces, adapted to the project's own conventions (file locations, naming, how other sections are written).
Templates: `<skill>/assets/site-nextjs-tailwind4/`. Read two existing section types and their components first and
copy their structure.

## 1. The page-builder section type

From `easy-section.schema.ts`: an object type (name it the way the project names section types, for example
`section.easy`, replacing `__BLOCK_TYPE__`) with one required reference to the target type (`__TARGET_TYPE__`).
Register it where the project registers section types, and add it to the page builder array's `of` list. If the
project uses a generated schema or types (`sanity schema extract`, TypeGen), rerun that step.

## 2. The renderer

From `EasySection.tsx`: outputs the stored HTML. Wrap it in the project's own section wrapper (the component that sets
container width, vertical padding and theme), exactly as other sections are wrapped; the generated HTML is the inside
of that wrapper. Map the new `_type` to it in the section registry, and add `EASY_SECTION_PROJECTION` (the referenced
document's `html`) to the page query's projection for that `_type`.

Named fields (editing a generated section's texts per page) are not part of v0: the section renders as generated.

## 3. Keep the generated classes in the CSS build

Tailwind only generates classes it sees in scanned files, and generated sections live in the dataset. From
`easy-sections-classes.mjs`:

1. Copy it into the app's `scripts/`; fill the env names the app already uses for the project id, dataset and a read
   token (`__PROJECT_ID_ENV__`, `__DATASET_ENV__`, `__READ_TOKEN_ENV__`), the target type, and the output file (for
   example `src/generated/easy-sections.html`).
2. Tailwind v4: add `@source "<relative path to that file>";` to the global CSS entry. Tailwind v3: add the file to
   `content`.
3. Run it before builds (`"prebuild": "node scripts/easy-sections-classes.mjs"`, chained with an existing prebuild) and
   once now. Commit the generated file so a build without network still has the classes.

A section generated after the last deploy shows unstyled classes on the deployed site until the next build: say so in
the report (a deploy hook on publish is the usual fix).
