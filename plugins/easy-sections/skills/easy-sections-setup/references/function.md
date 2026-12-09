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

## Install

1. Copy the npm package's `function/` into `<repo>/sanity-functions/easy-sections/`. Take the same version the Studio
   installed: `npm pack sanity-plugin-easy-sections@<version>` in a temporary folder, then
   `tar -xzf sanity-plugin-easy-sections-<version>.tgz package/function` and move `package/function` there.
2. `npm install` inside that folder (it has its own `package.json`; do not add it to a workspace). Add
   `sanity-functions/easy-sections/node_modules` to `.gitignore`.
3. Copy `<skill>/assets/blueprint/sanity.blueprint.js` next to it as `sanity-functions/sanity.blueprint.js` and fill
   `__PROJECT_ID__`, `__DATASET__`, `__FUNCTION_DIR__` (`easy-sections`) and `__INSTANCE__` (empty string unless another
   Easy Sections install listens on the same dataset; then a short name, and the plugin gets the same `instance`).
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
3. Update the Studio plugin to the same version, and the prompt box: copy the new `GenerateSectionField.tsx` (or add
   the `OpenInEasySections` line to the project's own field component, `references/studio.md`). The new template imports
   the attachment pickers from the plugin, so it needs the plugin of the same version. Fill the plugin's `attachments`
   option from the probe (`references/studio.md`).
4. Redeploy (hard stop: ask before): `npx @sanity/cli@8.37.1 blueprints deploy` in `sanity-functions/`. The Function
   env (key, model) stays.

## Deploy (hard stop: ask before)

```bash
cd sanity-functions
npx @sanity/cli@8.37.1 blueprints init --project-id <projectId> --stack-name <stack name>
npx @sanity/cli@8.37.1 blueprints deploy
```

`init` may write its own `sanity.blueprint.js`; keep yours (init into a temporary folder and copy its
`.sanity/blueprint.config.json` if needed). The first deploy takes about 90 s. Commit the Blueprint and
`.sanity/blueprint.config.json` (no secrets in them).

## Key and model (hard stop: ask before)

Ask once, together with the deploy question if possible ("deploy the stack and set the key from `<file>`?").

```bash
set -a; . <env file with the key>; set +a
npx @sanity/cli@8.37.1 functions env add <function name> OPENROUTER_API_KEY "$OPENROUTER_API_KEY" | sed "s/$OPENROUTER_API_KEY/<redacted>/g"
npx @sanity/cli@8.37.1 functions env list <function name>
```

For another provider, use its key name and also set `SECTION_MODEL_PROVIDER` (and `SECTION_MODEL` for `openai`), as
the "Model choice" table says. Run `env add` one call at a time (several in one loop have silently set nothing) and
check every name with `env list`, which shows names only. Set `EASY_SECTIONS_TARGET_TYPE` when the target type is not
`generatedSection`.
