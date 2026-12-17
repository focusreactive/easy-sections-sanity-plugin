<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/focusreactive/easy-sections-sanity-plugin/main/docs/images/logo-white.png">
  <img src="https://raw.githubusercontent.com/focusreactive/easy-sections-sanity-plugin/main/docs/images/logo.png" alt="Easy Sections logo" width="96" height="96">
</picture>

# Easy Sections for Sanity

Describe a page section in Sanity Studio. Get it in your site's own design, with its texts, images and links as
regular fields that editors fill on each page.

- **Your content goes in.** Attach documents, images and pages to the prompt. The generator writes their content into
  the section, and its links point to the pages.
- **Your editors keep control.** Every placement of the section has its own values. Change a text, swap an image or
  point a link to a page, and the section on the site follows.
- **Your design, your accounts.** The generator runs as a Sanity Function in your project, on your model key, and uses
  only your Tailwind classes. Nothing runs on our servers.

A one-time setup in your website repository connects Easy Sections to your site: a coding agent runs the setup skill
from the [GitHub repository](https://github.com/focusreactive/easy-sections-sanity-plugin). After that, editors make
new sections in Studio without new code.

One thing needs the site's build: a new section's classes reach the site's CSS with the next build after it is
published (the build collects the classes of the published sections), so start one on publish, for example with a
deploy hook. Until then the site shows the section's content without its styles. The Easy Sections tool in Studio
shows it styled without a build.

![Generated sections in the design system of a test site](https://cdn.jsdelivr.net/npm/sanity-plugin-easy-sections/docs/generated-sections.jpg)

## Your content in a generated section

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

## What is in this package

- A Studio plugin: the **Easy Sections** tool. Its home has a prompt box and a card per generated section. A card
  opens the section editor: the preview at four widths and in every theme, the section's fields, elements selected on
  the frame as targets for the next prompt, a version picker, and **Apply**, which points the documents that use an
  earlier version to the latest one, as drafts for the editor to publish.
- A Sanity Function that generates the section, and a Blueprint to deploy it. You copy both into your project.

## Install

Do not install it by hand. The `easy-sections-setup` skill does the whole setup in your website repository: it reads
the project, extracts the design system, deploys the Function, installs this package and proves the result with a
test section.

With Claude Code:

```
/plugin marketplace add focusreactive/easy-sections-sanity-plugin
/plugin install easy-sections@easy-sections
```

Then ask the agent in your repository: "Set up Easy Sections".

The agent stops twice and waits for you. This is expected:

1. **Model key.** It needs an OpenRouter, Anthropic or OpenAI key for the Function. It never searches your machine for
   one. It names a gitignored file in your repository (`sanity-functions/.env`) and asks you to put the key there.
2. **Deploy permission.** It asks before it deploys the Function to your Sanity project. It also asks before every
   other write to Sanity. Answer yes, and it deploys, sets the key and runs a test generation.

## Before Generate is on

Generate stays off until the dataset has a design system document with a colour palette, fonts and 2 or more basic
elements (button, link, card and similar). The setup writes it; the tool lists what is missing. Changes per version:
[CHANGELOG.md](./CHANGELOG.md).

## Requirements

Sanity Studio 5, 6 or 7, a plan that allows Functions, a Tailwind CSS v4 site, a model key (OpenRouter, Anthropic or
OpenAI). Node.js 20.19 or 22.12 and newer.

## Plugin options

```ts
import { easySections } from "sanity-plugin-easy-sections";

export default defineConfig({
  plugins: [easySections({ targetType: "generatedSection" })],
});
```

`targetType` is the document type the sections are written to. `defineTargetType: true` adds a minimal one.
`apiVersion` sets the Sanity API version of the tool. `instance` names an install when several share one dataset.

`attachments` narrows the pickers next to the prompt (`false` hides them). Without it, "Documents" offers every
document type, and "Links" offers the types with a `slug` field, with `slug.current` as the path:

```ts
easySections({
  targetType: "generatedSection",
  attachments: {
    documentTypes: ["testimonial", "teamMember", "caseStudy"],
    pageTypes: ["page", "article"],
    pagePath: { page: "slug.current", article: '"/blog/" + slug.current' }, // GROQ, evaluated on the page
  },
});
```

The same pickers are exported for the page builder's prompt box: `AttachmentsInput`, `AttachmentChips`,
`EasySectionAttachment`.

A link that opens a generated section in the tool's section editor, for the page builder's field:
`<OpenInEasySections sectionId={id} />`, or `useEasySectionsLink(id)` for the bare URL. The URL is the Studio intent
`<studio base path>/intent/easy-sections/id=<section id>`, resolved to `<studio base path>/easy-sections/section/<section id>`.

## More

Setup details, configuration, the generator and the Function variables are in the
[repository README](https://github.com/focusreactive/easy-sections-sanity-plugin#readme).

## Built by FocusReactive

We are a Sanity agency partner. We build and maintain Sanity + Next.js sites: custom Studio, migrations, custom
plugins. [Work with us](https://focusreactive.com/sanity-expert-agency/).

## License

MIT, © FocusReactive.
