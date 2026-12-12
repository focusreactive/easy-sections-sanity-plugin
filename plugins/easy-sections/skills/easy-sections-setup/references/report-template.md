# Report

Start with the report shape from `SKILL.md`, filled from `.easy-sections/session.json`. The first line says `fresh`
for every completed install, a re-run included, and `incompatible` when the skill stopped. The "Editable fields" line
names the choices of `references/site-fresh.md`, step 4 (the project's own link type or rich text, when used). The
"Test" line says whether the test page is published or a draft that passes the Studio's validation; a test page with
a validation error is not a finished test. The "Code checks" line holds only what `references/verify.md`, step 10,
ran last in the final tree; a check that was not rerun after the last change is "not run", not "pass". The "Next"
line starts with the commit: the install's files with the generated classes file (for example
`src/generated/easy-sections.html`, the output of `easy-sections:classes`), which a build without network needs.
Then, only if relevant:

- **Needs you**: the one or two things the user must do (add credit to the model key, deploy the site so the new
  classes ship, allow publishing the test page).
- **Decisions taken**: each `decision` from the session, one line each.
- **Files changed**: a short list grouped by part (Function, Blueprint, Studio, site).
- **How editors use it**: on a page, add the page builder's generated-section item → describe the section in its
  prompt box → Generate; the item picks the section in 30–90 s. Or: Studio → Easy Sections → describe → pick the result
  in the item's reference field. Under "Content" the item lists the section's texts, rich texts, images and links
  with the generated values; the editor changes them as fields of the page, and "Reset to generated" goes back. To
  change a section's layout or look: "Open in Easy Sections" under the picked section (or its card in
  the tool) → select elements on the preview → what to change → Enter → a new version; "Apply" in the editor puts the
  latest version on the pages as drafts to publish. Click-to-edit in the Presentation tool does not reach the fields
  of a generated section yet: a click on its text opens nothing, and the editor changes the fields in the page form
  (the item's "Content").

No secrets, no token values, no full command transcripts.
