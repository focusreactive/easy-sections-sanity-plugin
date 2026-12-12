# Verify

Prove the whole path before reporting success. A deployed stack and a started Studio are not proof.

1. A test request (hard stop if the user has not allowed test writes):

```bash
node <skill>/assets/request.mjs --project=<projectId> --dataset=<dataset> --instance=<instance or omit> \
  --prompt="A section with a short heading, one sentence of intro and three cards, each with an icon, a title, one sentence and a link." \
  --out=out/easy-sections/test-section.html
```

Expect `status: done` in 30–90 s, `lintErrors: 0`, a `result` reference. Exit code 2 means no Function picked it up
(check the Blueprint filter, `instance`, the dataset). `failed` shows the error (key, model id, credits).

2. Place it on a page: on the page the user named, or on a new draft page (`drafts.<id>`) with a test slug, add one
   page-builder item of the new section type referencing the `result` (no `values`: the page shows what was generated).

   A new test page must be a page an editor can publish. The API does not run the Studio's validation, so a page
   written with only a title and the item can miss fields its own type requires (a theme, a header, a slug rule),
   and Studio then keeps Publish disabled whatever the section holds. Build it from a real page:
   - read one published page of the same type and copy it: a new `_id`, a test title and a test slug that follows
     the type's slug rule, the page builder array replaced by the one item, everything else as it is (the fields the
     type requires, the language, the layout references); set the page's "no index" field when the type has one;
   - write it through the Sanity API (`<skill>/scripts/sanity-api.mjs`);
   - check it against the Studio schema before going on. Read the written draft back whole (with `_rev`,
     `_createdAt`, `_updatedAt`), save it as one line of NDJSON with the `_id` without `drafts.`, and in the Studio
     folder run
     `npx @sanity/cli@8.37.1 documents validate --file <absolute path to the file> --level error --format ndjson -y`
     (the project's own `sanity` script works too). No output line and exit code 0 mean the page is valid; each
     line names a field (`path`) and its error. Fix every error (take the value from the page you copied) and
     repeat until there is none.

   Then run the classes script (`easy-sections:classes`), start the site and open the page (drafts need the project's preview or draft mode;
   if there is none, publish the test page only with the user's permission).
3. Look at it: a screenshot of the section at desktop and mobile width if a browser tool is available; otherwise fetch
   the page HTML and check the section's text is there and its classes have CSS.

   Read the browser console of the test page after a full load, at both widths. An error or a warning that comes
   from a generated section (broken SVG path data: `<path> attribute d: Expected number`; an image that does not
   load; invalid markup) fails this check, also when the section looks right. The section's own lint result of 0
   errors does not replace this. Do not leave such a section on the page and do not only note it in the report:
   generate the section again (a new request; fix the rule in the design-system document first when the rule let
   it through) and put the new one in its place, or take the item off the page. Open the page again and read the
   console again. Messages of the site's own code, which the page had before the install, are not part of this
   check; name them in the report. Without a browser tool: say in the report that the console was not read.

   When the project's insert menu
   shows a preview image per section type, save the desktop screenshot as the new type's image, in the folder, name
   and size the other types use (`references/studio.md`).
4. Open Studio → "Easy Sections": the home shows the test section as a card with its preview, "v1" and "1 version".
   Click the card: the section editor opens at `easy-sections/section/<section id>`. Check: the width buttons (Mobile,
   Tablet, Laptop, Desktop) and the theme buttons change the frame; the panel lists the section's fields with their
   values; a click on an element in the frame outlines it, adds it under "About:" above the prompt and highlights its
   field; hovering a field outlines its element; editing a field changes the frame only.
5. The prompt box (a second generation; the same test-write permission): on the test page, add an empty page-builder
   item of the section type, describe a short section in "Describe the section", click Generate. Expect the field to
   pick the new section in 30–90 s and the page preview to show it. Without a browser tool, ask the user to run this
   check and say so in the report.
6. Editable fields (writes drafts of the test page only; the same permission): open the test page in Studio and the
   item from step 2. Under "Content" the item lists the section's fields in the section's order, repeated items as
   blocks ("Card 1", "Card 2"), each with the generated value. Then:
   - change one text (type in its input);
   - click "Edit text" on a rich text and change it in the editor (make a word bold);
   - click "Replace image" on an image and select or upload another image;
   - click "Change link" on a link, choose a page and pick one of the `pageRoutes` pages.

   Check the edits in the site's draft view. When the probe's `drafts` is not `none`, this is required, not a
   choice: open the test page the way the probe recorded (turn draft mode on through its route, or open the page in
   the Presentation tool) and look at the draft there. The edits are drafts, and the draft view is what an editor
   sees while editing; a check on the published page does not cover it. Do not publish the page and restart the dev
   server in place of this. If the draft view does not open (the route asks for a secret, Presentation shows an
   error), find out why and fix or report it: that is a finding about the install, not a reason to go around it.
   Only when `drafts` is `none`: publish the test page (the user's permission), reload the site (restart the dev
   server if it caches published content) and check there; say in the report that the site has no draft view.

   Expect: the new text; the rich text in the site's rich text markup; the new image's URL as the `src`; the page's
   path, as the site routes it, as the `href`; every other field as generated; the section still in the site's
   wrapper and styles.
   In the draft view an edit shows without a restart of the dev server (after a reload, or live when the site
   listens to content changes).
   Then clear a field that shows "required": the field says it is required and the document gets a validation
   error, and Publish is disabled. Click "Reset to generated" on it: the error goes, the generated value is back
   and Publish is enabled again. If Publish stays disabled, the page itself is not valid: go back to step 2. Leave
   the other changed values in place for the next step. Without a browser tool: write the same three values into the draft item's
   `values` through the API (a `text`, an `image` with an existing asset, a `link` with a page reference), fetch the
   draft page's HTML and check the three results; ask the user to check the inputs and the validation error in
   Studio, and say so in the report.
7. Change a section (a third generation; the same permission): on that item, the field shows the picked section and
   "Open in Easy Sections" (no prompt box). Click the link: the section editor opens at
   `easy-sections/section/<section id>`. Select the heading on the frame, write "make it shorter" and press Enter.
   Expect: the editor locks with a spinner, a clock and the sent prompt (with the selected element under "Selected
   elements"); in 30–90 s it unlocks and shows the new version. Then:
   - the version picker reads "Version 2 (latest) of 2" and lists v2 with this prompt and v1 with the first one;
   - a new section document with `basedOn` = the previous section and `version` = its version + 1; the previous
     section document and the page's reference are unchanged;
   - only the asked change in the frame; the home card shows "v2" and "2 versions".
   Pick v1 in the picker: the frame shows v1 and a note says a prompt now makes the new latest version from v1. Open
   the link again (it names v1): the editor shows v2 with a note that the link named v1.
   A result without `basedOn` means the deployed Function or Blueprint is older than this version: update both
   (`references/function.md`, "Update an existing install").
   Apply (writes drafts of the test page only; the same permission): click "Apply v2…" in the toolbar. The dialog
   lists the test page (it uses the earlier version) with a link that opens it in the Studio form, and says every
   instance will be replaced and nothing is published. Click Apply. Expect: the page row shows "changed", the dialog
   says to publish; the test page now has a draft whose item references the new version (same `_key`, the item's
   other fields unchanged, `values` included), and the published page still references the earlier version. Open
   the draft page again: the values changed in step 6 are still shown, now in the new version. In the item, a value
   whose field the new version dropped is not listed. A second Apply is disabled;
   after reopening the dialog the page shows "skipped" on Apply, because its draft already uses this version. Publish
   the test page only with the user's permission.

8. Attachments (a fourth generation; the same permission). Pick one of each kind from the dataset: an image asset, a
   content document of a `documentTypes` type with a name and a text (a team member, a testimonial), a page of a
   `pageTypes` type and its path as the site routes it, and an existing generated section. In the prompt box of an
   empty item: write "A section about <the document's subject>: its text, the image, and a button to <the page>.
   Look like the attached section.", then "Attach:" → Images, Documents, Links, Reference sections, one each, and
   Generate. In each picker check: cards with a thumbnail (the document's own preview media, the section's render),
   a picked card has a ring and a check, the type chips and search narrow the grid, scrolling to the end loads more,
   and a fourth reference section is refused with "At most 3". After "Use", the chips with thumbnails show under the
   prompt, also while it runs. Without a browser tool, run the same through the script:

   ```bash
   node <skill>/assets/request.mjs --project=<projectId> --dataset=<dataset> --instance=<instance or omit> \
     --prompt="…" --out=out/easy-sections/attachments.html \
     --attachments='[{"kind":"image","ref":"<image asset id>"},{"kind":"document","ref":"<document id>","title":"<title>"},{"kind":"link","ref":"<page id>","title":"<title>","path":"<path>"},{"kind":"section","ref":"<section id>","title":"<name>"}]'
   ```

   Expect in the result: the image's CDN URL as an `<img src>` with an alt that describes it; the document's own
   texts (names, quote, numbers) instead of invented copy; the page's path as the `href` of the button; the layout
   and card anatomy of the reference section, with new copy; `lintErrors: 0`; no note about missing attachments. A
   result that ignores all four means the deployed Function or Blueprint is older than this version (see
   `references/function.md`, "Update an existing install"). In Studio → "Easy Sections", the request shows the four
   attachments as chips.

9. The test page as you leave it. Later steps added sections to it (steps 5, 7 and 8), so check the final page, not
   the one of step 3:
   - it has no validation error (Studio: Publish is enabled; without a browser tool: the `documents validate` check
     of step 2 on the current draft). Publish it only with the user's permission; when it stays a draft, say so in
     the report;
   - it loads without a console error from any generated section on it (the console rule of step 3, for every
     section the page now holds). Replace or remove a section that logs one before you write the report.

10. Code checks, last. Run the project's typecheck and lint (and its tests, if it has them) once more now, in the
    tree as you leave it, after every other step has stopped changing files. Write "pass" into the report only for
    a check that ran after the last change and exited 0, with the command you ran.
    - Do not run a production build while a dev server of the same app runs: both write into the build folder, and
      the build leaves generated type files that fail the next typecheck (Next.js: `.next/types` next to the dev
      server's `.next/dev/types`). Stop the dev server first, or skip the build and say so in the report.
    - If a build did run, remove what it generated (Next.js: `rm -rf .next/types`; the folder is build output and
      gitignored) and run the typecheck again before you report it.
    - A check that fails only on a generated file is still a failure of the tree you leave: clear it, do not explain
      it away.

Record `verify` done with the request id, time, the page URL and the result of each code check.
