---
name: easy-sections-setup
description: Use when setting up, verifying or repairing Easy Sections in a website repository - the Sanity Studio plugin that generates page sections from a prompt in a Sanity Function on the user's own model key, matched to the site's design system. Probes the project (Sanity project and dataset, Studio, framework, page builder, styling), picks a mode (integrated, fresh, incompatible), extracts the design system into the dataset, deploys the Function with the key, installs the plugin and, for a fresh project, the site side, then proves it with a test section on a page.
---

# Easy Sections setup

Run from the root of the user's website repository. The result: an editor opens Sanity Studio, writes a prompt in the
"Easy Sections" tool, and 30–90 seconds later gets a section in the site's own design that can be placed on a page and
renders on the site. No server is added: generation runs in a Sanity Function in the user's Sanity project.

Paths below are relative to this skill's folder (`<skill>`).

## How to run

- **English only.** Messages, questions and the report are in English, whatever language other agent rules or the
  conversation use.
- **zsh-safe commands.** The user's shell can be zsh (the macOS default). Call scripts directly
  (`node <skill>/scripts/session-state.mjs start ...`) or through a shell function, never through a command kept in a
  variable (`$ss start ...` fails in zsh). Quote globs in arguments: `grep -r --include='*.ts'`, not `--include=*.ts`.
- **Stay inside the repository.** Read only the user's repository. Never `cd` above its root and never search the
  parent folders or the home directory, for keys or for anything else.

## Parts you install

| Part | From | Into |
| --- | --- | --- |
| Studio plugin `sanity-plugin-easy-sections` | npm | the Studio app's dependencies and `sanity.config` |
| The generation Function | the npm package's `function/` folder (same version as the plugin) | `<repo>/sanity-functions/easy-sections/` (or the project's existing functions folder) |
| Prompt box in the page builder | `<skill>/assets/studio/GenerateSectionField.tsx` (+ `ExistingFieldExample.tsx` for a field with its own component) | the Studio, on the page-builder section's reference field |
| Blueprint | `<skill>/assets/blueprint/sanity.blueprint.js` | the folder that holds the Function, next to it |
| The design-system document | `<skill>/assets/extract-prompt.md` + `<skill>/assets/collect.mjs` | the dataset (`easySections.designSystem`) |
| Site side (fresh mode only) | `<skill>/assets/site-nextjs-tailwind4/` | the project's schema, section renderer and build |

## Session state

Keep progress in `.easy-sections/session.json` with `node <skill>/scripts/session-state.mjs` (`init`, `start --step=…`,
`done --step=… --note=…`, `fact --key=… --value=…`, `decision --what=… --why=…`, `blocker --code=… --message=…`, `show`).
Steps: `probe`, `mode`, `design-system`, `function`, `studio`, `site`, `verify`, `report`. Add `.easy-sections/` to
`.gitignore`. Never write a secret into the session file.

## First pass

Run these probes in parallel, read-only, then record each result as a fact. Details: [references/probe.md](references/probe.md).

1. Sanity access: `npx @sanity/cli@8.37.1 --version`; the CLI login (`npx @sanity/cli@8.37.1 projects list` succeeds); the project id and
   dataset from the Studio config and env files (report which file, never the token values).
2. Studio: where it lives (embedded route in the app, or a standalone Studio package), its config file, the Sanity
   major version and `@sanity/ui` major.
3. Framework and router; package manager; monorepo layout.
4. Page builder: the document type(s) that hold an array of section objects, the field name, how a section type is
   registered and how the frontend maps a section `_type` to a component.
5. Styling: Tailwind v4 (CSS-first, `@import "tailwindcss"`), Tailwind v3 (config file), or other.
6. An existing generated-section integration: a document type holding generated HTML and a page-builder section that
   references it.
7. Attachments: the document types that are pages of the site and how their path is built (`pageRoutes`), and the
   content document types a section could be built from (`contentTypes`). They fill the plugin's `attachments` option.

## Mode

Choose exactly one and record it (`decision`).

- `integrated`: Sanity page builder + a generated-section type, a page-builder section that places it and a renderer
  already exist. Install the design system, the Function and the plugin (`targetType` = that type). Skip the site step.
- `fresh`: Sanity page builder and Tailwind (v4 preferred; v3 works with a content entry instead of `@source`), no
  integration. Do everything, including the site side from templates ([references/site-fresh.md](references/site-fresh.md)).
- `incompatible`: no Sanity, no page built from an array of sections, or no way to render stored HTML with the site's
  classes. Stop and report what is missing and what would make it compatible (for example a page builder field).

## Steps

| Step | Reference | Ask the user for |
| --- | --- | --- |
| Design system into the dataset | [design-system.md](references/design-system.md) | the dataset to write to, when it is not obvious or is a production dataset |
| Function and model key | [function.md](references/function.md) | nothing about the model (default: OpenRouter, `anthropic/claude-opus-5.5`); the key only when the repository's env files have none, and then into the one fixed file the reference names |
| Studio plugin | [studio.md](references/studio.md) | nothing |
| Site side (fresh) | [site-fresh.md](references/site-fresh.md) | nothing, unless the page builder has several document types (ask which) |
| Verify | [verify.md](references/verify.md) | a page to test on, or permission to create a draft test page |
| Report | [report-template.md](references/report-template.md) | nothing |

Continue on your own between steps. Stop only for a hard stop below or a real blocker.

## Hard stops

Ask before (unless the user already answered in the request):

- writing to a dataset (the design-system document, a test request, a test page) — and never to a dataset the user did
  not name;
- deploying a Blueprint (it creates or changes a stack in the user's Sanity project);
- setting the model key in the Function env.

Never:

- read env files or other files outside the user's repository, or look for keys under other names than
  `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`; a machine holds keys of other projects, and reading them
  is a leak even when nothing is printed;
- ask the user to choose a provider or a model, or ask "where is the key" with a free-form answer;
- print, log or commit a key or token; pass the key to `sanity functions env add` from a variable or file, not inline
  text you echo;
- deploy into an existing stack you did not create in this session, or change another Function's Blueprint;
- edit the project's existing sections' code beyond registering the new section type and renderer, adding the
  prompt box to the reference field of the section that places generated sections, and adding the `basedOn` field to
  the generated-section type;
- push, open a PR, or publish anything.

## Report shape

```text
Easy Sections setup: integrated | fresh | incompatible
Project: <repo name>  Sanity: <projectId>/<dataset>  Studio: <path>  Framework: <name>
Design system: <size, files, examples> | not written
Function: <stack name>, <function name>, model <provider/model> | not deployed
Plugin: <targetType>, instance <name or none>, prompt box on <section type>.<field> | not installed
Attachments: documents <types or all>, pages <type → path, …> | defaults
Site side: installed | existing | skipped
Test: <request id> <status> in <seconds> s, <lint errors> lint errors, page <url> | not run
Model: <model id>; change it with `npx @sanity/cli@8.37.1 functions env add <function name> SECTION_MODEL <id>`
Next: <one concrete step for the user>
```
