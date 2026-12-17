# Studio plugin and the section type

## The plugin

1. Add the package to the Studio app with the project's package manager: `npm install sanity-plugin-easy-sections`
   (`pnpm add`, `yarn add`). Peer dependencies: `sanity` 5, 6 or 7 and React 19 (`@sanity/ui` 4 comes with the plugin).
2. Register it in the config's `plugins` after `structureTool()` and `presentationTool()`, so "Easy Sections" is the
   third tab (the second when there is no Presentation tool). Never put it first: the first tool is the Studio's start
   page.

```ts
import { easySections } from "sanity-plugin-easy-sections";

easySections({
  targetType: "<type>",
  defineTargetType: true,
  instance: "<only if the Blueprint has one: another install listens on the same dataset>",
  attachments: {
    documentTypes: [<the probe's contentTypes>],
    pageTypes: [<the probe's pageRoutes types>],
    pagePath: { <type>: "<GROQ path expression>", ... }, // from pageRoutes; leave out types whose path is slug.current
  },
})
```

- `targetType`: the document type of generated sections. Pick a name that does not exist yet (default
  `easySection`), keep `defineTargetType: true` (the plugin defines the type), and set the Function env
  `EASY_SECTIONS_TARGET_TYPE` to the same name. On a re-run, keep the name the first run chose.
- `attachments`: the pickers next to the prompt ("Attach: Images, Documents, Links, Reference sections"): card grids
  with the Studio's previews of the documents (their schema's `preview`), a type filter with counts and search; Links
  also takes a typed URL or path. Images and reference sections need no options. Fill `documentTypes` and `pageTypes`/`pagePath` from the probe (`contentTypes`,
  `pageRoutes`) so editors see only content and real pages, and links get the paths the site routes. Check each path
  expression with one query before writing it into the config, for example
  `*[_type == "article"][0]{"path": "/blog/" + slug.current}`, and compare it with the URL the site shows for that
  document. Without options, "Documents" lists every document type and "Links" the types with a `slug` field, with
  `slug.current` as the path. A path without a leading slash gets one.

3. Add the section type to the page builder (below).
4. Typecheck the Studio app (`tsc --noEmit` or the project's script) and start it: the "Easy Sections" tool appears in
   the top bar after Structure and Presentation. If the Studio uses a strict CSP, allow `srcdoc` iframes (the preview).

## The section type in the page builder

One page-builder section type places a generated section on a page and holds the page's own content for it.
Templates: `<skill>/assets/studio/`. They are project code, not plugin exports: copy them and adapt them. Read two
existing section types first and follow their structure (file locations, naming, groups, common style fields).

| File | What it is | What to change |
| --- | --- | --- |
| `easy-section.schema.ts` | The section type: `section` (a required reference to the target type) and `values` (the page's values for the section's named fields) | Fill `__BLOCK_TYPE__` (name it the way the project names section types, for example `section.easy`), `__TARGET_TYPE__`, `__PAGE_TYPE__` (the probe's pageRoutes types). Add what every section of the project has (groups, an icon, the common style fields, a preview image for the insert menu when the menu loads one per type: [verify.md](verify.md), step 3, makes it) |
| `GenerateSectionField.tsx` | The `section` field: the prompt box while no section is picked, "Open in Easy Sections" once one is | Fill `__INSTANCE__` (empty string unless the Blueprint and the plugin use an instance). Keep the `API_VERSION` unless the project pins another one |
| `EasySectionFieldsInput.tsx` | The input of `values` ("Content"): one input per field of the picked section. Also the inputs of a value's image (another image drops the old alt text) and link (another kind of target drops the fields of the first) | Nothing |
| `easy-section-fields.ts` | The field list, the generated values, the start values, the validation | Only the places marked "Adapt", when the project has its own link type or rich text (see [site-fresh.md](site-fresh.md), "Adapt the link and the rich text") |
| `easy-section-form-internals.ts` | Three Studio form APIs the Content input needs (`FormInput`, `useFormCallbacks`, `FormCallbacksProvider`); Studio has no public replacement for them | The import source, by the project's installed `sanity` version (the probe's `studio.versions`, resolved from the Studio folder, not the repository root): 6.28 or later, 7 included, keeps the internal entry `sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy`; 5.x and 6.x before 6.28 import from `"sanity"`. Studio 7 removed them from `"sanity"`, and the internal entry does not exist before 6.28 |

1. Copy the five files where the project keeps a section's schema and its custom inputs (one folder for the section
   is fine), named the way the project names files and components. In a project with a standalone Studio they go
   into the Studio package.
2. Register the type where the project registers section types, and add it to the page builder array's `of` list.
   When the page builder has several document types, ask which ones get the section.
3. Typecheck, and run the project's formatter and linter on the copied files. If the project uses a generated schema
   or types (`sanity schema extract`, TypeGen), rerun that step after the site side is in place
   ([site-fresh.md](site-fresh.md), step 6).

The templates import `OpenInEasySections`, `AttachmentsInput` and `AttachmentChips` from the plugin. A typecheck error
on these imports means the installed plugin is older than this skill: install the version this skill came with.

What the editor gets:

- **The prompt box.** While the item has no section picked, the `section` field shows "Describe the section" and
  Generate, and picks the result when it is done. Under the prompt, "Attach:" adds images, documents, links and
  reference sections; the request carries them. The attachment pickers come from the plugin (`AttachmentsInput`,
  `AttachmentChips`, configured by the plugin's `attachments` option). The request type and the Function are the same
  as for the tool: nothing else to deploy.
- **Open in Easy Sections.** Once a section is picked, the field shows the picker and a link under it. Changes to a
  section are made in the tool: the link opens the tool's section editor for that section (the latest version of its
  chain, with a note when the link named an older one). The link comes from the plugin (`OpenInEasySections`;
  `useEasySectionsLink(id)` gives the bare URL), so the template does not hardcode the tool's path. The URL is the
  Studio intent `<studio base path>/intent/easy-sections/id=<section id>`, which opens
  `<studio base path>/easy-sections/section/<section id>`.
- **Content.** The `values` field lists the fields of the picked section, in the section's order, from the section's
  stored `schema` (JSON the Function writes:
  `{ version: 1, fields: [{ name, kind, required? } | { name, kind: "group", count, fields: [...] }] }`). Repeated
  items are blocks ("Card 1", "Card 2"). Each field starts with the generated value, read from the section's `html`.
  A text is edited in place. A rich text, an image and a link show the generated value and a button ("Edit text",
  "Replace image", "Change link"); the button stores the generated value on the item, and the field's own Sanity input
  takes over (the Portable Text editor, image upload and select, the link with a URL or a page reference).
- **Stored values.** A changed field is one object in `values`: `name` (the field's name; inside a group
  `card[2].title`), `kind` (`text`, `richtext`, `image`, `link`) and the value of its kind. A field the editor did not
  change has no object, and the page shows the generated content. "Reset to generated" removes the object.
- **Empty and required.** A field the editor emptied shows nothing on the page: its element is left out (a link
  keeps its element and loses the `href`). A field the section marks `data-required` cannot be emptied: the item
  gets a validation error, and Studio does not publish the page.
- **Versions.** A new version of a section keeps its field names, so the values stay valid after **Apply** (Apply
  changes only the reference). A stored value whose field the new version dropped is not shown and not deleted; the
  site ignores it.

The inputs carry attributes for checks in a browser: `data-easy-sections-field="<name>"` on each field,
`data-easy-sections-value="<name>"` on a text input or a generated value, `data-easy-sections-edit="<name>"` on its
button, `data-easy-sections-reset="<name>"` on "Reset to generated".
