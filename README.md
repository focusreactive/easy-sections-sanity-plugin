<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/easy-sections-logo-wide-white.png">
    <img src="docs/images/easy-sections-logo-wide.png" alt="Easy Sections" width="420">
  </picture>
</p>

<h1 align="center">Vibe coding inside Sanity Studio</h1>

<p align="center">
  <b>Build new page sections without a developer, right in the CMS.</b><br>
  Describe a section in Sanity Studio. Get it in your site's own design, filled with your content, with its texts,
  images and links as regular fields that editors change on each page.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/sanity-plugin-easy-sections">npm</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="https://focusreactive.com/blog/easy-sections-sanity-plugin/">Blog post</a> ·
  <a href="https://focusreactive.com/sanity-expert-agency/">Sanity development by FocusReactive</a>
</p>

<!-- Video: the Easy Sections demo goes here (a GitHub user-attachments video, added in the web editor). -->

![The Easy Sections tool in Sanity Studio: a generated section in the section editor, one card selected, its field highlighted, a change request in the prompt](docs/images/section-editor.jpg)

## Your content goes in

Attach images, documents, links and pages to the prompt. The generator writes the document's content into the
section, places the photos and points the links to your pages.

![Left: the prompt of an empty section with an image, a guide document, three links and two reference sections attached. Right: the generated section on the page in the Presentation tool](docs/images/content-in.jpg)

<sub>Left: the prompt with its attachments. Right: the generated section on the page, with the guide's title, cover
and chapters.</sub>

## It stays editable

A generated section is not a picture of a page. Its texts, images and links are regular fields of the page. Every
placement of the section has its own values: change a text, swap an image or point a link to a page, and the section
on the site follows.

![Left: one generated section placed twice, with a different photo, title and numbers. Right: a section on the page and its fields in the page form](docs/images/editable-fields.jpg)

<sub>Left: one section, two placements, different content. Right: the section's label, title, description and people
as fields of the page.</sub>

## Your design, your accounts

The generator runs as a Sanity Function in your project, on your model key, and uses only your Tailwind classes.
Nothing runs on our servers.

A one-time setup in your website repository connects Easy Sections to your site: a coding agent runs the setup skill
from this repository. After that, editors make new sections in Studio without new code.

One thing needs the site's build: a new section's classes reach the site's CSS with the next build after it is
published (the build collects the classes of the published sections), so start one on publish, for example with a
deploy hook. Until then the site shows the section's content without its styles. The Easy Sections tool in Studio
shows it styled without a build.

Need help with Sanity or Easy Sections on your site? [FocusReactive](https://focusreactive.com/sanity-expert-agency/)
builds and runs Sanity projects.

## In Sanity Studio

The tool's home has a prompt box for a new section and a card for every generated section: its preview, title,
number of versions and last change. A generation in progress or a failed one has its own card until the section
exists. The editor describes a section, presses **Generate** and sees the card in 30–90 seconds.

A card opens the section editor: one frame with the section at mobile, tablet, laptop or desktop width, in each theme
of the design system; a panel with the section's fields (the texts, images and links a page fills) and their values;
and a prompt at the bottom. Clicking an element on the frame selects it and highlights its field, and the reverse.
Field values you try in the editor are a preview only. The page keeps its own values.

![The section editor of a release notes section with the version picker open: version 2 and the prompt that made it, version 1 below](docs/images/section-versions.jpg)

<sub>The section editor: the frame at desktop width, the section's fields on the right, the version picker open.</sub>

## On the page

The generated section is one more section type in the page builder. The setup skill adds the type to the Studio and
its renderer to the site. The editor adds it next to the native sections and picks a generated section, or generates
one right there: an empty item shows a prompt box, and the item picks the new section when it is ready.

Under the picked section the item lists the section's texts, rich texts, images and links as regular fields of the
page, each with the generated value. The editor changes a text in place, edits a rich text in the Portable Text
editor, replaces an image, and points a link to a URL or to a page of the site. A field that is not changed shows
what was generated, "Reset to generated" goes back to it, and a field the section marks as required cannot be
emptied. The site fills the values into the section by field name and renders it in its own section wrapper; rich
text goes through the site's own markup.

### Your content in a generated section

The generator marks what an editor may change:

```html
<section>
  <img data-image="background" src="…" alt="Wind farm at dusk">
  <h2 data-text="heading">Every turbine gets its own all-clear</h2>
  <ul>
    <li data-group="item"><span data-text="label">Strike alerts per turbine</span></li>
    <li data-group="item"><span data-text="label">Automatic shutdown window</span></li>
  </ul>
  <a data-link="cta" href="/grids">See how grids use Acme</a>
</section>
```

On the page, these marks are fields: `background`, `heading`, `item[1].label`, `item[2].label`, `cta`. Each
placement of the section stores its own values. The site puts them in by field name when it renders the page, and
`cta` can point to a page document, so the link follows the page's slug.

To change a generated section, the editor opens it in the section editor (**Open in Easy Sections** under a picked
section on the page, or its card in the tool), optionally selects elements on the frame, writes what to change ("make
the cards three columns", "a shorter heading", "add a button") and presses Enter. The selected elements go with the
prompt as its targets. The result is a new version of the section, a new document next to the old one: the old
version stays as it is on the pages that use it. The new version keeps the field names, so the page's content stays
in place. While it generates, the editor is locked and shows the progress.

The version picker shows every version of the section, newest first, with the prompt that made it. The latest is
shown by default; a prompt sent while an older version is shown makes the new latest version from that one.

To put the latest version on the pages, **Apply** in the editor's toolbar lists the documents that use any earlier
version of the section, each a link to its Studio form, and says that every instance in them will be replaced.
**Apply** in that dialog points every such reference to the latest version. It writes drafts only (the existing draft,
or a new one made from the published document) and never publishes: the editor reviews and publishes each document.
The dialog then shows per document whether it changed, was skipped (already on this version) or failed, and why.

<p align="center"><img src="docs/images/next-to-site-sections.jpg" alt="The Acme site: the site's own stats section, a generated before-and-after section, the site's own industries section" width="600"></p>

<sub>A test site: the site's own stats section, a generated before-and-after section, the site's own industries
section.</sub>

## What is in this repository

| Part | Path | How you get it |
| --- | --- | --- |
| Studio plugin, Function and Blueprint templates | [`packages/sanity-plugin-easy-sections`](packages/sanity-plugin-easy-sections) | `npm install sanity-plugin-easy-sections` |
| Setup skill `easy-sections-setup` | [`plugins/easy-sections/skills/easy-sections-setup`](plugins/easy-sections/skills/easy-sections-setup) | From this repository, as a Claude Code plugin or a copied skill folder |

The skill does the setup. It is run by your coding agent inside your website repository: it reads the project,
extracts the design system, deploys the Function, installs the plugin and proves the result with a test section.

## Requirements

- A Sanity project with Sanity Studio 5, 6 or 7, and a plan that allows Functions.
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

2. Start the new session and ask `Set up Easy Sections`
   

3. The skill:
   - probes the project, and stops with the reason when it is incompatible (no Sanity page builder, no Tailwind);
   - extracts the design system into a dataset document;
   - installs the plugin, the Function and the Blueprint;
   - adds the generated-section type to the page builder (prompt box, editable fields) and its renderer to the site;
   - stops and asks before every write to Sanity, every deploy and before it needs your model key (see below);
   - generates a test section, places it on a page and writes a report.

   The agent stops twice and waits for you, and this is expected:
   - **Model key.** It needs an OpenRouter, Anthropic or OpenAI key for the Function. It never searches your machine
     for one. It names a gitignored file in your repository (`sanity-functions/.env`) and asks you to put the key there.
   - **Deploy permission.** It asks before it deploys the Function to your Sanity project, and before every other
     write to Sanity. After your yes it deploys, sets the key and runs a test generation.

4. Open Sanity Studio, go to **Easy Sections** (or add an empty generated section to a page), describe a section and
   press **Generate**.

A typical setup takes 30 to 40 minutes of agent time, most of it in the final checks.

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
- **The Function** runs on every new request. Its model, provider and key are environment variables of the Function,
  never stored in code or in the dataset.
- **The site** renders the generated section through its own renderer, inside its own section wrapper, with the
  page's values filled into the section's named fields. New sections' classes reach a deployed site with the next
  build.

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

Model choice: Opus 5.5 is the default and gives the best sections (30–85 s and $0.16–0.27 per section in our tests).
Sonnet 5.5 is the balanced setting: faster and cheaper (15–40 s, $0.04–0.16), close in quality on typical sections.
Haiku 5.5 is the low-cost setting (under $0.01), with looser spacing and wrapping.

## Status

Version 0.1. It has been installed by the setup skill on a Next.js site without any prior integration and on an
Astro site with a standalone Studio, and by hand on a Next.js site that already rendered generated sections.

Last full check, 2026-12-12: two fresh installs in a row by the setup skill, each from a clean Claude Code session,
on a Next.js 16 site with Sanity 6 and Tailwind 4 (an embedded Studio, the site's own link type, draft mode and the
Presentation tool). Both passed without a repair by hand. A second agent then checked each install in the Studio
and on the site:

- the install: the typecheck passes, the site and the Studio start, no file of an existing section is changed;
- a section generated from the prompt box in a page item, placed by itself, rendered in the site's wrapper and
  styles at desktop and mobile width, with no console error;
- editable fields: the item lists the section's texts, rich texts, images and links with the generated values;
  a change of each kind shows on the draft page, a link to a page renders the page's path, "Reset to generated"
  goes back, and an emptied required field is a validation error that disables Publish;
- refining: a follow-up prompt on a selected element makes a new version, and Apply puts it on the page with the
  page's own values kept.

The plugin in these runs was the local 0.1.4 build, not the npm package: the templates of the setup skill need it.

Studio 7 check, 2026-12-17, with the 0.1.5 package: the tool and the attachment pickers load with no console error
in Studio 7.1.0, 6.28.2 and 5.31.2, and the package typechecks against all three. The setup skill's page-builder
templates typecheck against Studio 7.1.0.

Clean template check, 2026-12-17: the setup skill installed Easy Sections 0.1.5 into Sanity's own
`sanity-template-nextjs-clean` (Next.js 16, Tailwind 4, a standalone Studio raised to 7.1.0) from a clean headless
Claude Code session, with no hints about the site, in 19 minutes and without a repair by hand. Typecheck and lint
pass. With `next build` and `next start`, a section published after the build shows its classes only after the next
build. In Studio 7.1.0 on that site, the page builder's prompt box made a section in 15 seconds for $0.07 (one
generation, lint clean); a text, an image and a button label changed on the page reached the site, and "Reset to
generated" brought the generated text back. The section has two columns on desktop and one on mobile.

Design system gate, 0.1.6, 2026-12-17: with no design system document in the dataset, Generate is off in the tool and
in the page builder's prompt box, with the message; with the clean template's document it is on. The Function refuses
a request with the same message. Checked in Studio 7.1.0 on the clean template site.

Known gaps:

- No path yet for Tailwind v3 or plain CSS sites.
- Editable fields come from the setup skill's Next.js templates; the Astro path has no check of them yet.
- Click-to-edit in the Presentation tool does not reach the fields of a generated section: the editor changes them
  in the page form.
- Refining and attachments need the Function and the Blueprint of this version: an install made before it must
  update both (see the setup skill's `references/function.md`).
- Attachments (images, documents, links, reference sections next to the prompt): in both runs the installer
  generated a section from all four kinds through the Studio pickers; the second agent did not repeat it. The tool
  does not show the attachments of a finished request.
- The Function is copied into your project; updating means copying the new version and redeploying.

## Development

```
npm install
npm run build
```

The plugin source is in `packages/sanity-plugin-easy-sections/src`, the Function in `function/`. The class lint in
`function/lib/lint-core.mjs` is a bundled build of the lint used by FocusReactive's Section Studio.

## Built by FocusReactive

We are a Sanity agency partner. We build and maintain Sanity + Next.js sites: custom Studio, migrations, custom
plugins. [Work with us](https://focusreactive.com/sanity-expert-agency/).

## License

MIT, © FocusReactive.
