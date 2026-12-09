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
4. Open Studio → "Easy Sections": the test request is listed as done with its preview.
5. The prompt box (a second generation; the same test-write permission): on the test page, add an empty page-builder
   item of the section type, describe a short section in "Describe the section", click Generate. Expect the field to
   pick the new section in 30–90 s and the page preview to show it. Without a browser tool, ask the user to run this
   check and say so in the report.
6. Change a section (a third generation; the same permission): on that item, the field shows the picked section and
   "Open in Easy Sections" (no prompt box). Click the link: the tool opens at `easy-sections/section/<section id>` with
   the section's preview and Refine ready. Write a small change ("make the heading shorter"), click Refine. Expect in
   30–90 s:
   - a new request marked "refine", its preview next to the previous version;
   - a new section document with `basedOn` = the previous section and `version` = its version + 1; the previous
     section document and the page's reference are unchanged;
   - only the asked change in the preview; after the editor picks the new version in the page item's reference field,
     the item's content (texts, images, links filled on the page) is still shown, because the field names are kept.
   Also open the link for a section that no request in the tool made (an older or hand-made one): the tool shows the
   section with "Opened by link" and Refine.
   A result without `basedOn` means the deployed Function or Blueprint is older than this version: update both
   (`references/function.md`, "Update an existing install").
   Apply (writes drafts of the test page only; the same permission): on the refined request, the "Apply this
   version" block lists the test page (it uses the earlier version), with a link that opens it in the Studio form.
   Click Apply. Expect: the page row shows "changed", the block says to publish; the test page now has a draft whose
   item references the new version (same `_key`, the item's other fields unchanged), and the published page still
   references the earlier version. A second Apply is disabled; after reloading the tool the page shows "skipped" on
   Apply, because its draft already uses this version. Publish the test page only with the user's permission.

7. Attachments (a fourth generation; the same permission). Pick one of each kind from the dataset: an image asset, a
   content document of a `documentTypes` type with a name and a text (a team member, a testimonial), a page of a
   `pageTypes` type and its path as the site routes it, and an existing generated section. In the prompt box of an
   empty item: write "A section about <the document's subject>: its text, the image, and a button to <the page>.
   Look like the attached section.", then "Attach:" → Images, Documents, Links, Reference sections, one each, and
   Generate. While it runs, the chips show under the prompt. Without a browser tool, run the same through the script:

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
