# Design system into the dataset

The Function has no repository. It generates from one dataset document, `easySections.designSystem` (`easySections.designSystem.<instance>` when an instance name is set), which this step
writes: design rules, the design system's CSS, example sections as static HTML, a slice of source files the model can
read, image URLs in use, the section wrapper, a preview shell and fonts.

## 1. Extract

Read `<skill>/assets/extract-prompt.md` and follow it yourself in this repository (you are the extractor). It writes
`out/easy-sections/extract.json`. It takes 5–10 minutes: read at least eight existing sections before writing rules.

Check the result before collecting:

- every path in `cssEntries` and `files` exists;
- `rules` names real classes from the project (spot-check five against the CSS);
- `wrapper` contains `{{MARKUP}}`; `shell` contains `@@CSS@@`, `@@THEME@@` and `@@SECTION@@`;
- each example uses only classes that exist, marks editable content (`data-text`, `data-link`, …) and has no wrapper;
- `fontFaces` URLs are served by the deployed site (its public folder or a font CDN). If the site loads fonts through
  a framework helper (for example `next/font`), copy the font files into the public folder under
  `public/easy-sections/fonts/` and point `fontFaces` there, so the Studio preview renders in the right font.

## 2. Collect and write (hard stop: ask before writing to the dataset)

```bash
node <skill>/assets/collect.mjs --project=<projectId> --dataset=<dataset> [--instance=<name>] --dry
node <skill>/assets/collect.mjs --project=<projectId> --dataset=<dataset> [--instance=<name>]
```

The script uses the Sanity CLI login (or `SANITY_AUTH_TOKEN`). The dry run prints the sizes; a document over 1 MB
means the file slice is too big: cut `files` to the most typical sections and primitives. Typical: 100–200 KB.

Record `design-system` done with the sizes. Re-running this step later updates generation without a redeploy.
