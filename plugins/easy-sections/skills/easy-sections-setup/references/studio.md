1. Add the package to the Studio app with the project's package manager: `npm install sanity-plugin-easy-sections`
   (`pnpm add`, `yarn add`). Peer dependencies: `sanity` 5 or 6, `@sanity/ui` 3 or 4, React 18 or 19.
2. Register it in the config's `plugins` after `structureTool()` and `presentationTool()`, so "Easy Sections" is the
   third tab (the second when there is no Presentation tool). Never put it first: the first tool is the Studio's start
   page.

```ts
import { easySections } from "sanity-plugin-easy-sections";

easySections({ targetType: "<type>", defineTargetType: <true in fresh mode when the type does not exist>, instance: "<only if set on the Blueprint>" })
```

- `integrated`: `targetType` = the existing generated-section type; `defineTargetType` false.
- `fresh`: pick a type name that does not exist yet (default `easySection`), `defineTargetType: true`, and set the
  Function env `EASY_SECTIONS_TARGET_TYPE` to the same name.

3. Add the prompt box to the page builder (below).
4. Typecheck the Studio app (`tsc --noEmit` or the project's script) and start it: the "Easy Sections" tool appears in
   the top bar after Structure and Presentation. If the Studio uses a strict CSP, allow `srcdoc` iframes (the preview).

## Prompt box in the page builder

Editors generate a section right where they place it: while the page-builder section's reference field has no
generated section picked, the field shows "Describe the section" and Generate, and picks the result when it is done.
Once a section is picked, the field shows "Change this section" under the picker: the editor writes what to change,
the Function makes a new version (a new document with `basedOn` and `version` + 1; the old one stays as it is on other
pages), and the field picks it. "Back to previous version" picks the section the current one was made from.
This is project code, not a plugin export. Template: `<skill>/assets/studio/GenerateSectionField.tsx`.

1. Copy it next to the section type's schema (or where the Studio keeps its custom inputs), named the way the project
   names components. Fill `__INSTANCE__` (empty string unless the Blueprint and the plugin use an instance). Keep the
   `API_VERSION` unless the project pins another one.
2. Wire it on the reference field to the target type:
   - The field has no `components.field`: set `components: { field: GenerateSectionField }` on it.
     - `integrated`: the existing page-builder section's reference field to the generated-section type.
     - `fresh`: the `section` field of the section type the skill adds (`easy-section.schema.ts`).
   - The field already has a `components.field` (a custom field that shows a preview, for example): keep that
     component and add the lines marked "Easy Sections" from `<skill>/assets/studio/ExistingFieldExample.tsx`: the
     import, `GenerateSection` above `props.renderDefault(props)` only while `props.value?._ref` is empty, and
     `ChangeSection` right under `props.renderDefault(props)` only while it is set. Do not copy the example file itself. If the component already renders an older in-page generator, put `GenerateSection`
     in its place and leave the old files in the project for the user to remove; say so in the report.
3. `integrated`: add a `basedOn` field to the existing generated-section document type, so Studio shows where a
   version came from instead of an "unknown field" warning (`fresh` with `defineTargetType: true` has it already):

   ```ts
   defineField({ name: "basedOn", title: "Based on", type: "reference", to: [{ type: "<the type's name>" }], weak: true, readOnly: true })
   ```

4. Typecheck. The request type and the Function are the same as for the tool: nothing else to deploy.

