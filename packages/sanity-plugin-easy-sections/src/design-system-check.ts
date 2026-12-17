// The design system gate: is there enough design information in the design system document for a generation to follow
// it? A loose checklist, not a count of sections (a site may not be built from sections at all):
//   palette     3 or more of the site's own colour tokens, or `colors` in a Tailwind config   required
//   fonts       a font token, a font-family rule, an @font-face, a next/font import, a web font  required
//               link, or font families named in the rules
//   tokens      spacing, radius, text size, shadow, breakpoint or container tokens             reported only
//   primitives  2 or more of button, link, card, heading, input, badge, image, avatar,         required
//               container, nav, seen in the rules, the examples or the site files
// The Studio (tool home, page builder prompt box) and the Function use this same function. The build copies the compiled
// file to `function/lib/design-system-check.mjs`, so it has no imports.

export type DesignSystemCheckInput = {
  designCss?: string | null;
  previewHead?: string | null;
  rules?: string | null;
  files?: { path?: string | null; text?: string | null }[] | null;
  examples?: { title?: string | null; html?: string | null }[] | null;
} | null;

export type DesignSystemItem = { ok: boolean; found: string[] };

export type DesignSystemCheck = {
  /** `missing`: no document; `thin`: the document exists but misses a required item; `ok`: generation can start. */
  status: "missing" | "thin" | "ok";
  palette: DesignSystemItem;
  fonts: DesignSystemItem;
  tokens: DesignSystemItem;
  primitives: DesignSystemItem;
  /** The required items that are not found, in words for the editor. */
  missing: string[];
};

/** The fields of the design system document the check reads (a GROQ projection). */
export const DESIGN_SYSTEM_CHECK_PROJECTION = `{designCss, previewHead, rules, "files": files[]{path, text}, "examples": examples[]{title, html}}`;

const COLOR_VALUE = /^\s*(#[0-9a-f]{3,8}\b|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\()/i;
const FONT_SIGNS: [string, RegExp][] = [
  ["font token", /--font-[\w-]+\s*:/],
  ["font-family", /font-family\s*:/],
  ["@font-face", /@font-face/],
  ["next/font", /from\s+["']next\/font\//],
  ["fontFamily in a Tailwind config", /fontFamily\s*:/],
  ["web font link", /fonts\.(googleapis|bunny)\.|use\.typekit\.net/],
];
// The extracted rules name the font families the site uses (a site on Tailwind's own font stacks has no font CSS).
const FONT_RULES = /\bfont-(sans|serif|mono)\b|\btypefaces?\b|\bfont (families|family|stacks?)\b|\bmono stack\b/i;
const TOKEN_SIGNS: [string, RegExp][] = [
  ["spacing", /--spacing[\w-]*\s*:/],
  ["radius", /--radius[\w-]*\s*:/],
  ["text size", /--text-[\w-]+\s*:/],
  ["shadow", /--shadow-[\w-]+\s*:/],
  ["breakpoint", /--breakpoint-[\w-]+\s*:/],
  ["container", /--container-[\w-]+\s*:|@utility\s+container\b/],
];
const PRIMITIVES: [string, RegExp][] = [
  ["button", /\bbuttons?\b|\bbtn\b|<button\b/i],
  ["link", /\blinks?\b|<a\s/i],
  ["card", /\bcards?\b/i],
  ["heading", /\bheadings?\b|<h[1-6]\b/i],
  ["input", /\binputs?\b|<input\b|<textarea\b/i],
  ["badge", /\bbadges?\b|\bpills?\b|\bchips?\b/i],
  ["image", /\bimages?\b|<img\b/i],
  ["avatar", /\bavatars?\b/i],
  ["container", /\bcontainer\b/i],
  ["nav", /\bnav(bar|igation)?\b|<nav\b/i],
];

/** Runs the checklist on the design system document (or null when there is none). */
export function checkDesignSystem(doc: DesignSystemCheckInput): DesignSystemCheck {
  const files = doc?.files ?? [];
  const css = [doc?.designCss ?? "", ...files.filter((f) => /\.(css|scss|sass|less|pcss)$/i.test(f.path ?? "")).map((f) => f.text ?? "")].join("\n");
  const code = files.map((f) => f.text ?? "").join("\n");
  const all = [doc?.designCss ?? "", doc?.previewHead ?? "", doc?.rules ?? "", code].join("\n");

  // Palette: the site's own colour tokens (custom properties with a colour value), or colours in a Tailwind config.
  const colors = new Set<string>();
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)[;}]/g)) if (m[1].startsWith("--color-") || COLOR_VALUE.test(m[2])) colors.add(m[1]);
  const twColors = /\bcolors\s*:\s*\{/.test(code);
  const palette: DesignSystemItem = {
    ok: colors.size >= 3 || twColors,
    found: [...(colors.size ? [`${colors.size} colour tokens`] : []), ...(twColors ? ["colors in a Tailwind config"] : [])],
  };

  const fonts: DesignSystemItem = {
    ok: false,
    found: [...FONT_SIGNS.filter(([, re]) => re.test(all)).map(([name]) => name), ...(FONT_RULES.test(doc?.rules ?? "") ? ["font families in the rules"] : [])],
  };
  fonts.ok = fonts.found.length > 0;

  const tokens: DesignSystemItem = { ok: true, found: TOKEN_SIGNS.filter(([, re]) => re.test(css)).map(([name]) => name) };

  const primitiveText = [
    doc?.rules ?? "",
    ...(doc?.examples ?? []).flatMap((e) => [e.title ?? "", e.html ?? ""]),
    ...files.map((f) => `${f.path ?? ""}\n${f.text ?? ""}`),
  ].join("\n");
  const primitives: DesignSystemItem = { ok: false, found: PRIMITIVES.filter(([, re]) => re.test(primitiveText)).map(([name]) => name) };
  primitives.ok = primitives.found.length >= 2;

  const missing = [
    ...(palette.ok ? [] : ["a colour palette (3 or more colour tokens)"]),
    ...(fonts.ok ? [] : ["the fonts"]),
    ...(primitives.ok ? [] : ["2 or more basic elements, such as a button, a link or a card"]),
  ];
  return { status: !doc ? "missing" : missing.length ? "thin" : "ok", palette, fonts, tokens, primitives, missing: doc ? missing : ["the design system document"] };
}

/** One sentence for the editor when generation cannot start; null when it can. */
export function designSystemMessage(check: DesignSystemCheck): string | null {
  if (check.status === "ok") return null;
  if (check.status === "missing") return "Set up the design system first: this dataset has no design system document. Run the Easy Sections setup in the site repository.";
  return `Set up the design system first. Missing: ${check.missing.join("; ")}. Add them to the site's styles, then update the design system in the site repository.`;
}
