import { defineField, defineType } from "sanity";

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
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: "section.name" },
    prepare: ({ title }) => ({ title: title ?? "Generated section", subtitle: "Easy Sections" }),
  },
});
