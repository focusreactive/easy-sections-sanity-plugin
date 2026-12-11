# Easy Sections for Sanity

Describe a section in Sanity Studio and get it in your site's own design in about a minute.

Easy Sections generates page sections from a prompt. The generator runs as a Sanity Function in your own Sanity
project, on your own model key, and follows your site's design system: its Tailwind classes, its section anatomy, its
buttons and themes. Nothing runs on our servers, and there is no extra service to host.

![Three generated sections in the design system of Acme, our demo site](docs/images/generated-sections.jpg)

<sub>Three sections generated in the design system of Acme, our demo site, each with a photo from the site's dataset.</sub>

[![Video: a section from a prompt with attachments, its fields on the page, a refine, the preview widths](docs/images/video-poster.jpg)](https://focusreactive.com/media/posts/10-field-guide.mp4)

<sub>Video (3:38): a prompt with a document, an image, links and reference sections; the section on the page and its
fields; a refine that makes version 2; the preview at every width.</sub>

## In Sanity Studio

The tool's home has a prompt box for a new section and a card for every generated section: its preview, title,
number of versions and last change. A generation in progress or a failed one has its own card until the section
exists. The editor describes a section, presses **Generate** and sees the card in 30–90 seconds.

A card opens the section editor: one frame with the section at mobile, tablet, laptop or desktop width, in each theme
of the design system; a panel with the section's fields (the texts, images and links a page fills) and their values;
and a prompt at the bottom. Clicking an element on the frame selects it and highlights its field, and the reverse.
Field edits show in the frame only and are not saved.

![The section editor of the Easy Sections tool: a customer story section, one card selected on the frame, its field highlighted and a change request in the prompt](docs/images/section-editor.jpg)

<sub>The section editor: the section at desktop width, one card selected on the frame and its field highlighted on the
right, a change request in the prompt, the time, lint result, cost and model of the version at the bottom.</sub>

## On the page

In `integrated` mode the generated section is one more section type in the page builder. The editor adds it next to
the native sections and edits its texts, images and links as fields.

In `fresh` mode the skill adds the section type and the renderer to a site that had no generated sections before.

The editor can also generate right on the page: an empty generated-section item in the page builder shows a prompt
box, and the item picks the new section when it is ready. The skill adds this box to the project's Studio.

![A generated section on a page in the Presentation tool and its fields in the page form](docs/images/page-fields.jpg)

<sub>A generated section on a page of the demo site and its fields in the page form: label, title, description and one
group of fields per person.</sub>

To change a generated section, the editor opens it in the section editor (**Open in Easy Sections** under a picked
section on the page, or its card in the tool), optionally selects elements on the frame, writes what to change ("make
the cards three columns", "a shorter heading", "add a button") and presses Enter. The selected elements go with the
prompt as its targets. The result is a new version of the section, a new document next to the old one: the old
version stays as it is on the pages that use it. The new version keeps the field names, so the page's content stays
in place. While it generates, the editor is locked and shows the progress.

The version picker shows every version of the section, newest first, with the prompt that made it. The latest is
shown by default; a prompt sent while an older version is shown makes the new latest version from that one.

![The version picker of the section editor: version 2 with the prompt that made it, version 1 below](docs/images/versions.jpg)

To put the latest version on the pages, **Apply** in the editor's toolbar lists the documents that use any earlier
version of the section, each a link to its Studio form, and says that every instance in them will be replaced.
**Apply** in that dialog points every such reference to the latest version. It writes drafts only (the existing draft,
or a new one made from the published document) and never publishes: the editor reviews and publishes each document.
The dialog then shows per document whether it changed, was skipped (already on this version) or failed, and why.

## What is in this repository

| Part | Path | How you get it |
| --- | --- | --- |
| Studio plugin, Function and Blueprint templates | [`packages/sanity-plugin-easy-sections`](packages/sanity-plugin-easy-sections) | `npm install sanity-plugin-easy-sections` |
| Setup skill `easy-sections-setup` | [`plugins/easy-sections/skills/easy-sections-setup`](plugins/easy-sections/skills/easy-sections-setup) | From this repository, as a Claude Code plugin or a copied skill folder |

The skill does the setup. It is run by your coding agent inside your website repository: it reads the project,
extracts the design system, deploys the Function, installs the plugin and proves the result with a test section.

## Requirements

- A Sanity project with Sanity Studio 5 or 6, and a plan that allows Functions.
- A site styled with Tailwind CSS v4. Next.js is the tested path; other frameworks work if the agent can adapt the
  site templates (tested on Astro). Tailwind v3 and plain CSS are not supported yet.
- A model key: OpenRouter (any model it serves), Anthropic or OpenAI.
- A coding agent that can run skills, such as Claude Code.

## Quick start

1. Add the skill to Claude Code:

   ```
   /plugin marketplace add focusreactive/easy-sections-sanity-plugin
   /plugin install easy-sections@easy-sections
   ```

2. Start a new session in your website repository and ask: `Set up Easy Sections`.

3. The skill:
   - probes the project and picks a mode: `integrated` (the project already renders generated sections), `fresh`
     (it adds the section type and renderer), or `incompatible` (it stops and says why);
   - extracts the design system into a dataset document;
   - installs the plugin, the prompt box in the page builder, the Function and the Blueprint;
   - stops and asks before every write to Sanity, every deploy and before it needs your model key (see below);
   - generates a test section, places it on a page and writes a report.

   The agent stops twice and waits for you, and this is expected:
   - **Model key.** It needs an OpenRouter, Anthropic or OpenAI key for the Function. It looks only in the env files
     of your repository and never searches the rest of your machine. If there is no key, it names a gitignored file
     (`sanity-functions/.env`) and asks you to put the key there.
   - **Deploy permission.** It asks before it deploys the Function to your Sanity project, and before every other
     write to Sanity. After your yes it deploys, sets the key and runs a test generation.

4. Open Sanity Studio, go to **Easy Sections** (or add an empty generated section to a page), describe a section and
   press **Generate**.

The agent works on its own for 5 to 10 minutes. With your answers, a typical setup takes about 15 to 20 minutes.

Other agents: copy `plugins/easy-sections/skills/easy-sections-setup/` into the agent's skills folder.

## How it works

```mermaid
flowchart LR
  subgraph repo[Your repository]
    code[Components, Tailwind theme, existing sections]
    site[Site renderer]
  end
  subgraph sanity[Your Sanity project]
    studio[Studio: Easy Sections tool]
    req[(easySectionRequest)]
    ds[(Design-system document)]
    fn[Sanity Function: generator]
    out[(Generated section)]
  end
  model[Model provider, your key]

  code -- setup skill extracts once --> ds
  studio -- prompt --> req
  req -- on create --> fn
  ds --> fn
  fn <--> model
  fn --> out
  out --> studio
  out --> site
```

- **The design-system document** lives in your dataset. The setup skill writes it once from your repository: the
  generation rules in plain words, the theme CSS, a few typical sections as examples, a slice of your source files
  (section components, UI primitives, variants), the images the model may use, the section wrapper and the page shell
  for previews. Re-run the extraction when the design changes; no redeploy is needed.
- **The Studio plugin** adds two document types and the Easy Sections tool: a home with a prompt box and a card
  per generated section, and a section editor with the preview at four widths and every theme, the section's fields,
  click-to-select, a prompt that makes the next version, a version picker and Apply. Next to
  the prompt, the editor can attach what the section should use: images from the dataset, content documents (their
  content becomes the section's copy), pages to link to or any other address (their paths become the hrefs) and
  existing generated sections as references for the look. Each picker is a grid of cards with the Studio's own
  previews (the rendered section for a reference), filters by type with counts, search and keyboard navigation; what
  is attached shows as chips with thumbnails above the prompt.

  ![The image picker, the page form with the fields of a generated section and the prompt box with attachments](docs/images/attachments.jpg)
- **The Function** runs on every new request. Its model, provider and key are environment variables of the Function,
  never stored in code or in the dataset.
- **The site** renders the generated section through its own renderer, inside its own section wrapper. New sections'
  classes reach a deployed site with the next build.

### The generator

![How the generator makes a section](docs/images/generator.svg)

1. The Function reads the request and the design-system document.
2. The model gets the rules, the examples and the request. It can list, read and grep the source slice to find the
   components closest to the request.
3. It writes one static HTML section with only the site's classes, and marks the editable fields: `data-text`,
   `data-richtext`, `data-image`, `data-link`, `data-group` for repeated items.
4. A class lint runs inside the loop: every class must exist in the site's Tailwind design system, with no stray
   arbitrary values. The model fixes what the lint reports before it answers. If errors remain, one repair turn runs.
5. The Function compiles the CSS for the section's classes with the site's Tailwind theme, so Studio can preview it
   without the site running.
6. It writes the generated-section document (HTML, named fields, CSS, page shell) and links it from the request with
   the timings, token usage, cost and lint result. Anything the model could not do (for example an interactive
   carousel built as a static grid) is shown to the editor as a note.

A refine request (`basedOn` on the request) runs the same loop on an existing section: the model gets its HTML and
the change, with the rule to change only what is asked and keep the classes, copy, images and field names. The
result is a new document with `basedOn` (the source section) and `version` (the source's version + 1). Fields that
the new version dropped are listed in the request's note.

Attachments (`attachments` on the request) go after the prompt as compact text: each image's URL, size and alt
(the model also sees the images, so it places them and writes the alt by what they show); each document's fields as
JSON without system fields, with images as URLs and references as their titles; each page's title and path; each
reference section's HTML. Limits keep the cost bounded: 12 images, 6 documents (4,000 characters each), 12 links,
3 reference sections (10,000 characters each). Attachments that are missing or over a limit are listed in the note.

Rate limits and credit errors from the provider are retried with a back-off.

## Configuration

Function environment variables, set with `npx sanity functions env add <function> <NAME> <value>`:

| Variable | Default |
| --- | --- |
| `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` | required, for the chosen provider |
| `SECTION_MODEL_PROVIDER` | `openrouter` (or `anthropic`, `openai`) |
| `SECTION_MODEL` | `anthropic/claude-opus-5.5` (`claude-opus-5-5` with `anthropic`; required with `openai`) |
| `EASY_SECTIONS_TARGET_TYPE` | `generatedSection` |
| `SECTION_IMAGE_INPUT` | on; `false` sends attached images as URLs only, not as image input to the model |

Plugin options: `easySections({ targetType, defineTargetType, apiVersion, instance, attachments })`. See the
[package README](packages/sanity-plugin-easy-sections/README.md).

Model choice: Opus 5.5 is the default and gives the best sections: 30–85 s and $0.16–0.27 per section in our tests
(one site, five prompts, no attachments), $0.20–0.36 with attached images on our demo site.
Sonnet 5.5 is the balanced setting: faster and cheaper (15–40 s, $0.04–0.16), close in quality on typical sections.
Haiku 5.5 is the low-cost setting (under $0.01), with looser spacing and wrapping.

## Status

Version 0.1. It has been installed by the setup skill on a Next.js site without any prior integration and on an
Astro site with a standalone Studio, and by hand on a Next.js site that already rendered generated sections. Known
gaps:

- In `fresh` installs the section renders as generated: its texts are not yet editable as fields on the page.
- No path yet for Tailwind v3 or plain CSS sites.
- Refining a section (a follow-up prompt that makes a new version) and attachments (images, documents, links,
  reference sections next to the prompt) need the Function and the Blueprint of this version: an install made before
  it must update both (see the setup skill's `references/function.md`). Both run end to end in the Studio of our demo
  site (December 2026).
- The Function is copied into your project; updating means copying the new version and redeploying.

## Development

```
npm install
npm run build
```

The plugin source is in `packages/sanity-plugin-easy-sections/src`, the Function in `function/`. The class lint in
`function/lib/lint-core.mjs` is a bundled build of the lint used by FocusReactive's Section Studio.

## License

MIT, © FocusReactive.
