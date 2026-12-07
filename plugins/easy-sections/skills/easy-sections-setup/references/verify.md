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

Record `verify` done with the request id, time and the page URL.
