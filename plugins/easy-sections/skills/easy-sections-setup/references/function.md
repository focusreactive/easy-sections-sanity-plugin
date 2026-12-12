# Function and model key

The commands pin `@sanity/cli@8.37.1`: the latest CLI release can fail to install for a while after a publish. Use a newer pinned version when the project already has one.

## Model choice

Do not ask the user about the provider or the model. Choose from the key you find (see "Find the key"):

| Key found | Provider (`SECTION_MODEL_PROVIDER`) | Model (`SECTION_MODEL`) |
| --- | --- | --- |
| `OPENROUTER_API_KEY` (also when several keys are found) | `openrouter` (the default; do not set it) | `anthropic/claude-opus-5.5` (the default; do not set it) |
| only `ANTHROPIC_API_KEY` | `anthropic` | `claude-opus-5-5` (the default for this provider; do not set it) |
| only `OPENAI_API_KEY` | `openai` | `gpt-5.6-luna` (the Function has no default for `openai`; set it) |

Name the model in the report, with the one command that changes it. For reference, measured on one real site (five
briefs, the same lint and screenshots):

| Model (OpenRouter id) | Time per section | Cost per section | Quality |
| --- | --- | --- | --- |
| `anthropic/claude-opus-5.5` (default) | 30–85 s | $0.16–0.27 | Best sections |
| `anthropic/claude-sonnet-5.5` (balanced) | 15–40 s | $0.04–0.16 | Close to a hand-tuned generator on typical sections |
| `anthropic/claude-haiku-5.5` (low cost) | 15–30 s | under $0.01 | Correct, looser spacing and wrapping |
| `openai/gpt-5.6-luna` | about 30 s | about $0.01 | Worked on the one brief tried |

OpenRouter needs a little credit headroom: with a balance of a few dollars it refuses requests while others are in
flight; the Function retries.

## Find the key

Look only inside the user's repository, only in these files, and only for these three names:

- files: `.env` and `.env.local` at the repository root and in the Studio app's folder (when the Studio is a separate
  package), plus `sanity-functions/.env`;
- names: `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`.

Check the names only, never print the values:

```sh
grep -lE '^(OPENROUTER_API_KEY|ANTHROPIC_API_KEY|OPENAI_API_KEY)=' .env .env.local sanity-functions/.env 2>/dev/null
grep -oE '^(OPENROUTER_API_KEY|ANTHROPIC_API_KEY|OPENAI_API_KEY)=' <file found>
```

Never look in parent folders, the home directory or other repositories, and never use other variable names.

If no key is found, create `sanity-functions/.env` with one empty line `OPENROUTER_API_KEY=`, make sure `.env*` or
`sanity-functions/.env` is in `.gitignore`, and ask the user to put an OpenRouter key there. Say the exact path and the
variable name; do not ask where the key is. Continue the other steps, and set the key when the line has a value.

## Function name and instance

Two installs must never share a Function name or a request. Check both before the Blueprint is written.

**What the project already has** (read-only; the probe's `stacks`):

```bash
npx @sanity/cli@8.37.1 blueprints stacks --project-id <projectId> --json
npx @sanity/cli@8.37.1 blueprints info --stack <stack id> --project-id <projectId> --json   # once per stack
```

The first command lists the project's stacks (`stacks[].id`, `name`) without their functions. The second gives one
stack's functions in `stack.resources[]`: `name`, `type` (`sanity.function.document`),
`parameters.event.resource.id` (`<projectId>.<dataset>`) and `parameters.event.filter`. An Easy Sections function
has `easySectionRequest` in its filter. This repository's own stack, if a run of this skill made one, is the one in
`sanity-functions/.sanity/blueprint.config.json`; every other stack belongs to another install.

**The name** must be unique in the Sanity project. Environment variables belong to the function's name: a new
function with the name of an existing one starts with that function's variables, so it would run with another
install's key, model and target type. The Blueprint template builds the name from the dataset:
`easy-sections-<dataset>`, or `easy-sections-<dataset>-<instance>` with an instance. A project with several datasets
(production and staging) gets a different name for each. Leave `__FUNCTION_NAME__` empty, and check that no stack of
another install has a function of the name the template will build.

**The instance** is for the request, not for the name. Use one only when another install's Easy Sections function
listens on the same dataset (its `parameters.event.resource.id` is this project and dataset): without an instance
both functions take every request. Then choose a short name (the repository's name), and give it to the Blueprint
(`__INSTANCE__`), the Studio plugin (`instance`), the design-system document (`--instance`) and the test request. An
install on another dataset of the same project needs no instance: its name already differs.

| The listing shows | Do |
| --- | --- |
| no Easy Sections function, or only functions on other datasets | no instance; the name is `easy-sections-<dataset>` |
| another install's Easy Sections function on this dataset | an instance; the name is `easy-sections-<dataset>-<instance>` |
| this repository's own stack (a re-run) | keep its instance, and put its function's name into `__FUNCTION_NAME__` ("Update an existing install") |

Record the name and the instance (`fact`), and use this name wherever a command below says `<function name>`.

## Install

1. Copy the npm package's `function/` into `<repo>/sanity-functions/easy-sections/`. Take the same version the Studio
   installed: `npm pack sanity-plugin-easy-sections@<version>` in a temporary folder, then
   `tar -xzf sanity-plugin-easy-sections-<version>.tgz package/function` and move `package/function` there.
2. `npm install` inside that folder (it has its own `package.json`; do not add it to a workspace). Add
   `sanity-functions/easy-sections/node_modules` to `.gitignore`.
3. Copy `<skill>/assets/blueprint/sanity.blueprint.js` next to it as `sanity-functions/sanity.blueprint.js` and fill
   `__PROJECT_ID__`, `__DATASET__`, `__FUNCTION_DIR__` (`easy-sections`), `__INSTANCE__` and `__FUNCTION_NAME__` (both
   an empty string unless "Function name and instance" above says otherwise).
4. In that folder: `npm init -y` if there is no `package.json`, `npm install @sanity/blueprints`.

## Update an existing install

The Function and the Blueprint are copied into the project, so a new plugin version does not change them. An install
made before the refine feature (a prompt in the tool's section editor that makes a new version) must update both, or a refine request makes a new,
unrelated section:

Attachments (images, documents, links and reference sections next to the prompt) need the same update: an older
Function ignores them and generates from the prompt alone.

1. Replace `sanity-functions/easy-sections/` with the `function/` folder of the new package version (Install, step 1),
   and run `npm install` in it. Keep the project's own `.env` files.
2. In `sanity-functions/sanity.blueprint.js`, add `basedOn` and `attachments` to the event projection:
   `projection: '{_id, brief, variant, model, provider, instance, basedOn, attachments}'`. (The new Function reads
   `attachments` from the request itself when the projection lacks it, but keep the Blueprint in step.)
3. Update the Studio plugin to the same version, and the section type: copy the new templates of
   `<skill>/assets/studio/` over the project's copies and fill them again (`references/studio.md`). The prompt box
   imports the attachment pickers from the plugin, so it needs the plugin of the same version. Fill the plugin's
   `attachments` option from the probe (`references/studio.md`). An install without editable fields (a section type
   with only the `section` reference) also gets the new site templates (`references/site-fresh.md`).
4. Keep the Function's name. When the Blueprint is replaced with the new template, put the name the deployed
   function has (`easy-sections-generate` in installs made before the name came from the dataset) into
   `__FUNCTION_NAME__`: a function under a new name is a new function, without the key.
5. Redeploy (hard stop: ask before): `npx @sanity/cli@8.37.1 blueprints deploy` in `sanity-functions/`. The Function
   env (key, model) stays.

## Deploy (hard stop: ask before)

```bash
cd sanity-functions
npx @sanity/cli@8.37.1 blueprints init --project-id <projectId> --stack-name <stack name>
npx @sanity/cli@8.37.1 blueprints deploy
```

Name the stack like the function (`easy-sections-<dataset>`), so the project's stack list says which install it is.
`init` may write its own `sanity.blueprint.js`; keep yours (init into a temporary folder and copy its
`.sanity/blueprint.config.json` if needed). The first deploy takes about 90 s. Commit the Blueprint and
`.sanity/blueprint.config.json` (no secrets in them).

Right after the first deploy, before you set anything, list the new function's variables:

```bash
npx @sanity/cli@8.37.1 functions env list <function name>
```

It must show none. Variables you did not set mean the name is already in use in this project and the new function
took another install's environment. Do not use them and do not remove them: they belong to that install. Give this
install another name (an instance, or a distinct `__FUNCTION_NAME__`), deploy again and check again.

## Key and model (hard stop: ask before)

Ask once, together with the deploy question if possible ("deploy the stack and set the key from `<file>`?").

```bash
set -a; . <env file with the key>; set +a
npx @sanity/cli@8.37.1 functions env add <function name> OPENROUTER_API_KEY "$OPENROUTER_API_KEY" | sed "s/$OPENROUTER_API_KEY/<redacted>/g"
npx @sanity/cli@8.37.1 functions env list <function name>
```

For another provider, use its key name and also set `SECTION_MODEL_PROVIDER` (and `SECTION_MODEL` for `openai`), as
the "Model choice" table says. Run `env add` one call at a time (several in one loop have silently set nothing) and
check every name with `env list`, which shows names only. Always set `EASY_SECTIONS_TARGET_TYPE` to the plugin's
`targetType`. In the end `env list` shows exactly the names this run set: the key, `EASY_SECTIONS_TARGET_TYPE`, and
the provider and model only when the "Model choice" table says to set them.
