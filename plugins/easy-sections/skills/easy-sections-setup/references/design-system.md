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
- every inline SVG in `examples` is copied from the site's source, and the rules say an icon is copied whole from
  the listed files, never drawn from memory (the Function's lint rejects path data a browser cannot parse, but not a
  wrong shape);
- every arbitrary-value class in `rules` and `examples` (`text-[72px]`, also behind a variant: `2xl:text-[72px]`) is
  used by one of the `files`: the Function's lint accepts an arbitrary value only when the site's own listed code has
  it. Add the file that uses it; do not drop a step of the site's scale because of the lint;
- `@plugin` lines of the CSS entry stay in the collected CSS. The Function loads `@tailwindcss/typography`; the classes
  of any other plugin, and of a v3 config loaded with `@config`, are unknown to it, so `rules` and `examples` must not
  depend on them;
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

Generate stays off in the Studio, and the Function refuses a request, until the document passes the plugin's
checklist (`checkDesignSystem` in the package): a colour palette (3 or more colour tokens, or `colors` in a Tailwind
config), the fonts (a font token, `font-family`, `@font-face`, `next/font`, a web font link, or font families named in
`rules`), and 2 or more basic elements (button, link, card, heading, input, badge, image, avatar, container, nav) in
`rules`, `examples` or `files`. When the tool's home shows "Set up the design system first", it lists what is
missing: add it to the extract and collect again.
