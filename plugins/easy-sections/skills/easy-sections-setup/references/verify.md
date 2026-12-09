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
   page-builder item of the section type (integrated: the existing one; fresh: the new one) referencing the `result`.
   Write it through the Sanity API (`<skill>/scripts/sanity-api.mjs`), then run the classes script, start the site and
   open the page (drafts need the project's preview or draft mode; if there is none, publish the test page only with
   the user's permission).
3. Look at it: a screenshot of the section at desktop and mobile width if a browser tool is available; otherwise fetch
   the page HTML and check the section's text is there and its classes have CSS.
4. Open Studio → "Easy Sections": the home shows the test section as a card with its preview, "v1" and "1 version".
   Click the card: the section editor opens at `easy-sections/section/<section id>`. Check: the width buttons (Mobile,
   Tablet, Laptop, Desktop) and the theme buttons change the frame; the panel lists the section's fields with their
   values; a click on an element in the frame outlines it, adds it under "About:" above the prompt and highlights its
   field; hovering a field outlines its element; editing a field changes the frame only.
5. The prompt box (a second generation; the same test-write permission): on the test page, add an empty page-builder
   item of the section type, describe a short section in "Describe the section", click Generate. Expect the field to
   pick the new section in 30–90 s and the page preview to show it. Without a browser tool, ask the user to run this
   check and say so in the report.
6. Change a section (a third generation; the same permission): on that item, the field shows the picked section and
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
   other fields unchanged), and the published page still references the earlier version. A second Apply is disabled;
   after reopening the dialog the page shows "skipped" on Apply, because its draft already uses this version. Publish
   the test page only with the user's permission.

7. Attachments (a fourth generation; the same permission). Pick one of each kind from the dataset: an image asset, a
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

Record `verify` done with the request id, time and the page URL.
