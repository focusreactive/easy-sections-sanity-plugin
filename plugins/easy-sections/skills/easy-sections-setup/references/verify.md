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
6. Change a section (a third generation; the same permission): on that item, click "Change this section", write a
   small change ("make the heading shorter"), click Change. Expect in 30–90 s:
   - the field picks a new section document; it has `basedOn` = the previous section and `version` = its version + 1,
     and the previous section document is unchanged;
   - the page preview shows the change and nothing else changed; the item's content (texts, images, links filled on
     the page) is still shown, because the field names are kept;
   - "Back to previous version" picks the previous section again.
   The same from the tool: Studio → "Easy Sections" → the request → "Refine": a new request marked "refine", its
   preview next to the previous version.
   A result without `basedOn` means the deployed Function or Blueprint is older than this version: update both
   (`references/function.md`, "Update an existing install").

Record `verify` done with the request id, time and the page URL.
