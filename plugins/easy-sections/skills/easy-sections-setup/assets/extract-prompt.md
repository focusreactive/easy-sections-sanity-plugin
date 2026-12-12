You are preparing a website repository for an AI section generator that will run later without access to this
repository. The generator gets only what you write now (plus a deterministic copy of the files you list), and must
then produce new page sections, as static HTML, that look as if this site's own designers made them.

Work in the current directory, the site's repository. Read only; the one file you write is the output below.
Write everything (the JSON values and your final reply) in English, whatever language other instructions in this session use.

Ignore these paths completely (they are tooling, not the site): `.claude/`, `section-studio/`, `out/`, `node_modules/`,
`.next/`, `dist/`, `.git/`, any `*.lock` / lockfile, any `.env*` file.

## What to find

1. The stack: framework, how pages are built from sections (a page builder field in the CMS, a list of section
   components), and the styling system (Tailwind v4 CSS-first, Tailwind v3 with a config, plain CSS/SCSS, other).
2. The design system's source files: for Tailwind v4 the CSS entry that `@import "tailwindcss"` plus the files it
   imports and any global stylesheet with `@utility` / `@layer` rules the components rely on; for Tailwind v3 the
   config and global CSS; for plain CSS the stylesheets.
3. How one page section is wrapped on a page: the wrapper component that sets the container width, the vertical
   padding and the theme (if the site has themes). Write it as a static HTML string with `{{MARKUP}}` where the
   section's inside goes and `{{THEME}}` where a theme name goes (if themes exist).
4. The UI primitives (button, link, heading, tag/badge, icon, media, rich text) and how they look as classes.
5. The existing page sections: read at least eight different ones, their structure and the details they share.

## What to write

Write one JSON file to `out/easy-sections/extract.json` (create the folder) with exactly these keys:

```json
{
  "project": { "name": "", "framework": "", "styling": "tailwind-v4 | tailwind-v3 | css | other", "cms": "" },
  "cssEntries": ["repository-relative paths, in import order: the files that together define every class a section may use"],
  "themeDir": "folder holding the theme/token CSS files, or null",
  "themes": ["theme names if the site has themes, else []"],
  "richTextClass": "the class the site puts on a container of CMS rich text, or null",
  "wrapper": "<static HTML of the section wrapper with {{MARKUP}} and {{THEME}}>",
  "shell": "<a whole static HTML page for previewing one section in the CMS: <!doctype html>, a <link rel=\"stylesheet\" href=\"@@CSS@@\">, the body classes and page-level decorations the site's layout has (guide lines, background), and the wrapper with @@THEME@@ for the theme and <div data-rnd-html=\"true\">@@SECTION@@</div> for the section>",
  "fontFaces": "CSS: the @font-face rules and font CSS variables the site's fonts need, with src URLs the deployed site serves publicly (its /public folder or a font CDN), or an empty string",
  "copyLanguage": "the language the site's pages are written in (e.g. English)",
  "files": ["15 to 40 repository-relative paths the generator should be able to read later: the most typical section components, the UI primitives and their variants files, the class-merge helper; source files only"],
  "rules": "markdown, 4 to 9 KB: the design rules a generator must follow, written for this site",
  "examples": [{ "title": "", "basedOn": "path of the component", "html": "" }]
}
```

`rules` must cover, concretely and with the real class names: section anatomy (heading block, eyebrow/label, intro,
content, actions; alignment; how wide text runs), the container and any guide lines or borders the layout uses,
the type scale and weights, colour and themes (which utilities make a section work in every theme; what never to
hard-code), buttons and links (each variant and when the site uses it), cards and grids, spacing steps, radius and
shadow habits, images (aspect ratios, cropping, frames), icons, and a "never do" list of things that look off-system
here. State what the site does, not generic advice. Always include these general rules: images that show content (product UI, screenshots, diagrams, cards) are shown whole (`object-contain`), never cropped; only photos of people may be cropped; logos keep their proportions. Copy is written in the site's language unless the request explicitly asks for another. If the repository has a written design-system document, use it
but check it against the code; the code wins.

`examples`: three to five existing sections rewritten as static HTML **inside** the wrapper (no wrapper element, no
outer `<section>`, no page container, no padding the wrapper already gives), using only the site's classes, with
realistic copy and image URLs that appear in the repository or its CMS content if you can find them (else leave
`src` empty). Choose sections that differ (a heading with cards, a split with media, a list/steps, a stats or
logos row, a call to action). Mark editable content the way the generator will: `data-text="name"` on plain text
elements, `data-richtext="name"` (with the rich text class) on body text containers, `data-image="name"` on content
images, `data-link="name"` on every `<a>`, `data-group="name"` on each repeated item, `data-required` on fields the
section cannot do without.

Arbitrary values (`text-[72px]`, `2xl:mt-[3px]`): the generator's lint accepts such a class only when one of the
`files` you list uses the same utility. When the rules or the examples need one that the site itself uses, add the
file that uses it to `files` (the section wrapper and the heading primitive are typical). Never write an arbitrary
value the site's own code does not have: name the nearest step of the scale instead.

Icons: say where the site's icons come from (inline SVG, an icon component, a sprite, an icon font) and how a section
places one (size, stroke, colour classes). For inline SVG, give each icon the examples use as complete markup copied
from the source, character by character, and list the icon files in `files`. Write in the rules that an icon is
copied whole from those files and never drawn from memory, and that a section does without an icon when the files
have no fitting one. The generator's lint rejects SVG a browser cannot parse (path data, `points`, `viewBox`).

Be exact: the generator will copy what you write. When done, reply with one line: the path you wrote and the number
of sections you read.
