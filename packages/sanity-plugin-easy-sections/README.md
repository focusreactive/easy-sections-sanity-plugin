# Easy Sections for Sanity

Describe a section in Sanity Studio and get it in your site's own design in about a minute.

Easy Sections generates page sections from a prompt. The generator runs as a Sanity Function in your own Sanity
project, on your own model key, and follows your site's design system: its Tailwind classes, its section anatomy, its
buttons and themes. Nothing runs on our servers.

![Three generated sections in the design system of Acme, a demo site](https://cdn.jsdelivr.net/npm/sanity-plugin-easy-sections/docs/generated-sections.jpg)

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

## Requirements

Sanity Studio 5 or 6, a plan that allows Functions, a Tailwind CSS v4 site, a model key (OpenRouter, Anthropic or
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

MIT, © FocusReactive.
