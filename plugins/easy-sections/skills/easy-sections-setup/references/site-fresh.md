# Site side

The site renders a generated section in its own section wrapper, with the page item's values in the section's named
fields. Templates: `<skill>/assets/site-nextjs-tailwind4/` (Next.js App Router and Tailwind v4; see "Astro and other
frameworks" at the end). Adapt them to the project's own conventions (file locations, naming, how other sections are
written). Read two existing sections and their components first and copy their structure.

| File | What it is | What to change |
| --- | --- | --- |
| `fill-section.ts` | The fill helper: takes the section's HTML and the values, returns the HTML with each named field set. Pure TypeScript on the `parse5` parser | Nothing |
| `easy-section-data.ts` | The GROQ projection of the item, and how the stored values become the fill's values (rich text to HTML, image URL, link href) | Fill `__PAGE_PATH__`. The places marked "Adapt" |
| `EasySection.tsx` | The renderer: a server component that outputs the filled HTML | The props, as the project's sections take them; the project's section wrapper around it |
| `easy-sections-classes.mjs` | The build step that keeps the generated classes in the CSS | The env names, the target type, the output file |

## 1. Dependencies

Add to the site app, with the project's package manager: `parse5` (the HTML parser of the fill helper) and
`@portabletext/to-html` (rich text as an HTML string). Leave out `@portabletext/to-html` only when the project has
its own serializer that returns a string (step 4).

Pin the version. A package the lockfile already has as a dependency of another package (`parse5` and the
`@portabletext/*` packages often are, through `sanity`) is added at exactly that version, for example
`pnpm add parse5@8.0.1`: the install then adds one line and does not move the versions other packages use. Look the
version up in the lockfile first (`pnpm why parse5`, `npm ls parse5`). A package the lockfile does not have is added
at the newest version the project's Node version allows. After the install, the lockfile diff must show only the new
direct dependencies; if it moves another package, redo the install with the pinned version.

## 2. The query

Add `EASY_SECTION_PROJECTION` to the page query's projection for the new section `_type`, the way the project's other
sections add theirs (with `...,` before it when the item has other fields the renderer reads, such as a theme). It
reads:

- the referenced section: `_id`, `name`, `version`, `html`, `schema`;
- `values`: each value's `name`, `kind`, `text`, `richtext`, the image as `alt`, `url`, `width`, `height`, and the
  link as `kind`, `url` and the linked page's `path`.

`__PAGE_PATH__` is one GROQ expression that gives a page document's path, from the probe's `pageRoutes`. One page
type: `"/" + slug.current`. Several: `select(_type == "article" => "/blog/" + slug.current, "/" + slug.current)`.
Check it with one query against the dataset and compare the result with the URL the site shows for that page.

## 3. The renderer

From `EasySection.tsx`. Wrap its output in the project's own section wrapper (the component that sets container
width, vertical padding and theme), exactly as other sections are wrapped; the generated HTML is the inside of that
wrapper. Map the new `_type` to it in the section registry.

What the fill does, by field kind:

| Kind | Mark in the HTML | The value sets |
| --- | --- | --- |
| text | `data-text` | the element's text (escaped) |
| rich text | `data-richtext` | the container's content: the HTML from `richTextHtml` |
| image | `data-image` on `<img>` | `src` and `alt`; `srcset` and `sizes` are removed; `width` and `height` are updated when the element has them |
| link | `data-link` on `<a>` | `href` |

A field inside a repeated item (`data-group`) takes its value by item number: `card[2].title` is the title of the
second `card`. A field without a value keeps the generated content. A value whose name the section does not have is
ignored. A value the editor emptied removes the element (a link only loses its `href`).

`stegaClean` (from `@sanity/client/stega`): when the site fetches drafts with stega (Visual Editing, the Presentation
tool), strings carry invisible characters that break markup, names and URLs. Keep the call, and import it from where
the project imports it (`@sanity/client/stega`, `next-sanity`). Remove it only when the site never uses stega.

## 4. Adapt the link and the rich text

Decide from the probe (`linkType`, `richText`), record each choice (`decision`) and name it in the report.

**Link.** The template stores `{ kind: "url" | "page", url?, page? }`; `page` is a reference to the `pageRoutes`
types, and the query turns it into the page's path.

- The project has no link type of its own: keep the template.
- The project has its own link object (a URL or a page reference, with its own resolver): use it instead, so editors
  get the link input they know and the href is built the way the site builds every other link. Change five places:

  | Where | Change |
  | --- | --- |
  | `easy-section.schema.ts`, the `link` field | the project's link fields in place of `kind`, `url`, `page` |
  | `easy-section-fields.ts`, `linkOf` and the `link` line of `isEmpty` | the start value (the generated href as the project's "URL" variant; `#` is no target) and when a link is empty |
  | `easy-section-fields.ts`, `LINK_KIND_FIELD` and `LINK_KIND_FIELDS` | the project's field that says which kind of target the link has, and the fields each kind owns. `LinkValueInput` on the `link` field then removes the fields of the kind the editor left (an old address under a page link). Keep `components: { input: LinkValueInput }` on the field, unless the project's link type already cleans up itself |
  | `easy-section-data.ts`, the `link` line of the projection | the project's GROQ fragment for a link |
  | `easy-section-data.ts`, `hrefOf` | the project's function that resolves a link to an href |

**Rich text.** The template stores a small block array (paragraphs, bullet and numbered lists, bold, italic, links
with an `href`) and renders it with `@portabletext/to-html`. The generated container already has the site's rich text
class, so bare `<p>`, `<ul>` and `<a>` look like the site's other rich texts when that class styles its children.

- Compare with the markup the site's own serializer gives the same content (`<b>` or `<strong>`, classes on the
  elements, link attributes) and repeat the differences in `richTextComponents`. Classes written there are in a source
  file, so Tailwind sees them.
- The output must be an HTML string. Do not render the project's React Portable Text components to a string in a
  Next.js App Router server component (`react-dom/server` is not allowed there). When the project's serializer already
  returns a string, call it in `richTextHtml` and leave out `@portabletext/to-html`.
- Use the project's own block content type in the schema only when its serializer returns a string or editors need
  its extra styles. Then change the `richtext` field's `of`, the link annotation in `blocksOf`
  (`easy-section-fields.ts`), and the projection when annotations hold references.

**Image.** The template takes the asset's CDN URL with `auto=format` and a 2000 px limit (`imageSrc`). Use the
project's image URL builder there when it has one that returns a URL string. Crop and hotspot are not applied.

## 5. Keep the generated classes in the CSS build

Tailwind only generates classes it sees in scanned files, and generated sections live in the dataset. From
`easy-sections-classes.mjs`:

1. Copy it into the app's `scripts/`; fill the env names the app already uses for the project id, dataset and a read
   token (`__PROJECT_ID_ENV__`, `__DATASET_ENV__`, `__READ_TOKEN_ENV__`), the target type, and the output file (for
   example `src/generated/easy-sections.html`).
2. Tailwind v4: add `@source "<relative path to that file>";` to the global CSS entry. Tailwind v3: add the file to
   `content`.
3. Give it a name in the app's `package.json`: `"easy-sections:classes": "node scripts/easy-sections-classes.mjs"`.
   The report, the verify step and the user then name one command, `<package manager> run easy-sections:classes`.
4. Make it run before the build and before the dev server starts, by that name, the way the project's scripts allow:
   `"prebuild"` and `"predev"` that call `<package manager> run easy-sections:classes`, or the same call chained in
   front of the existing `build` and `dev` commands (`<package manager> run easy-sections:classes && <the command>`)
   when the package manager does not run `pre` scripts or the project already has them. Run it once now.
5. The generated file (for example `src/generated/easy-sections.html`) is committed with the rest of the install, so
   a build without network still has the classes. Do not add it to `.gitignore`; name it in the report's "Next" line.

A section generated after the last deploy shows unstyled classes on the deployed site until the next build: say so in
the report (a deploy hook on publish is the usual fix). The same holds for a running dev server: run
`easy-sections:classes` again after a new section is generated.

## 6. Check

If the project uses a generated schema or types (`sanity schema extract`, TypeGen), rerun that step first: the
schema has a new type and the query a new projection, and typed queries do not compile until the types are
regenerated. Then typecheck the site, and run the project's formatter and linter on the copied files. These checks
run once more at the very end of the verify step, in the final tree; the rules for them, and for a production build
next to a running dev server, are in [verify.md](verify.md), step 10.

## Astro and other frameworks

- `fill-section.ts` and `easy-section-data.ts` are plain TypeScript: copy them as they are and adapt
  `easy-section-data.ts` as above.
- `EasySection.tsx` becomes a component of the framework. Astro:
  `<div data-easy-section set:html={fillSection(section.html, fillValuesOf(values))} />` inside the site's section
  wrapper, with the same `stegaClean` call when the site uses Visual Editing.
- The projection goes into the page query, the section into the registry, and the classes script and its `@source`
  line stay the same.
