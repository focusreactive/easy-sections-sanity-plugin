// Easy Sections: the page-builder section type that places a generated section on a page.
//   section  the generated section (a reference): the prompt box while empty, "Open in Easy Sections" once picked
//   values   the page's own values for the section's named fields (texts, rich texts, images, links), by name;
//            the Content input lists the fields of the picked section (`EasySectionFieldsInput.tsx`)
//
// Placeholders the setup skill fills:
//   __BLOCK_TYPE__   the section type's name, as the project names its sections (for example `section.easy`)
//   __TARGET_TYPE__  the generated-section document type (the plugin's `targetType`)
//   __PAGE_TYPE__    the document types a link may point to: the site's page types (the probe's pageRoutes)
//
// Adapt to the project: the rich text's block type (`richtext`) and the link object (`link`), when the project has
// its own; then also `easy-section-fields.ts` (the start values) and the site's `easy-section-data.ts`.
import { defineArrayMember, defineField, defineType } from "sanity";

import { requiredValues, VALUE_TYPE } from "./easy-section-fields";
import { EasySectionFieldsInput, ImageValueInput, LinkValueInput } from "./EasySectionFieldsInput";
import { GenerateSectionField } from "./GenerateSectionField";

const PAGE_TYPES = ["__PAGE_TYPE__"];

/** A value shows only the input of its own kind. */
const notKind = (kind: string) => ({ parent }: { parent?: { kind?: string } }) => parent?.kind !== kind;

const easySectionValue = defineArrayMember({
  type: "object",
  name: VALUE_TYPE,
  title: "Field value",
  fields: [
    defineField({ name: "name", title: "Field", type: "string", readOnly: true }),
    defineField({ name: "kind", title: "Kind", type: "string", readOnly: true, options: { list: ["text", "richtext", "image", "link"] } }),
    defineField({ name: "text", title: "Text", type: "text", rows: 2, hidden: notKind("text") }),
    defineField({
      name: "richtext",
      title: "Rich text",
      type: "array",
      hidden: notKind("richtext"),
      of: [
        defineArrayMember({
          type: "block",
          styles: [{ title: "Normal", value: "normal" }],
          lists: [
            { title: "Bullet", value: "bullet" },
            { title: "Numbered", value: "number" },
          ],
          marks: {
            decorators: [
              { title: "Bold", value: "strong" },
              { title: "Italic", value: "em" },
            ],
            annotations: [{ name: "link", type: "object", title: "Link", fields: [{ name: "href", type: "string", title: "URL or path" }] }],
          },
        }),
      ],
    }),
    defineField({
      name: "image",
      title: "Image",
      type: "image",
      hidden: notKind("image"),
      // Another image drops the alt text of the image before it.
      components: { input: ImageValueInput },
      fields: [
        defineField({
          name: "alt",
          title: "Alt text",
          description: "What the image shows, for people who cannot see it. It is emptied when you replace the image: write a new one.",
          type: "string",
        }),
      ],
    }),
    defineField({
      name: "link",
      title: "Link",
      type: "object",
      hidden: notKind("link"),
      // Choosing the other kind of target removes what the first kind held (`LINK_KIND_FIELDS`).
      components: { input: LinkValueInput },
      fields: [
        defineField({
          name: "kind",
          title: "Link to",
          type: "string",
          options: { list: [{ title: "URL", value: "url" }, { title: "Page", value: "page" }], layout: "radio", direction: "horizontal" },
          initialValue: "url",
        }),
        defineField({ name: "url", title: "URL or path", type: "string", hidden: ({ parent }) => parent?.kind === "page" }),
        defineField({ name: "page", title: "Page", type: "reference", to: PAGE_TYPES.map((type) => ({ type })), hidden: ({ parent }) => parent?.kind !== "page" }),
      ],
    }),
  ],
  preview: {
    select: { name: "name", kind: "kind", text: "text", media: "image" },
    prepare: ({ name, kind, text, media }) => ({ title: name ?? "Field", subtitle: [kind, kind === "text" ? text : null].filter(Boolean).join(" · "), media }),
  },
});

export const easySectionBlock = defineType({
  name: "__BLOCK_TYPE__",
  title: "Generated section",
  type: "object",
  fields: [
    defineField({
      name: "section",
      title: "Section",
      type: "reference",
      to: [{ type: "__TARGET_TYPE__" }],
      // A generated section is made by the prompt box or the tool, never by hand.
      options: { disableNew: true },
      components: { field: GenerateSectionField },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "values",
      title: "Content",
      description: "The section's texts, images and links on this page. A field you do not change shows what was generated.",
      type: "array",
      of: [easySectionValue],
      components: { input: EasySectionFieldsInput },
      // A required field of the section (data-required) cannot be emptied.
      validation: (rule) => rule.custom(requiredValues),
    }),
  ],
  preview: {
    select: { title: "section.name", version: "section.version" },
    // An item without a section yet: say so, and do not repeat the type's title.
    prepare: ({ title, version }) =>
      title ? { title, subtitle: version ? `Easy Sections · v${version}` : "Easy Sections" } : { title: "Generated section", subtitle: "No section picked yet" },
  },
});
