import { defineField, defineType } from "sanity";

export const REQUEST_TYPE = "easySectionRequest";
export const DESIGN_SYSTEM_TYPE = "sectionDesignSystem";
export const DESIGN_SYSTEM_ID = "easySections.designSystem";

export function requestType(targetType: string) {
  return defineType({
    name: REQUEST_TYPE,
    title: "Section request",
    type: "document",
    readOnly: ({ document }) => Boolean(document?.status),
    fields: [
      defineField({ name: "brief", title: "Prompt", type: "text", rows: 6, validation: (r) => r.required() }),
      // A refine request: the section to change. The result is a new section document; the source stays as it is.
      defineField({ name: "basedOn", title: "Based on", type: "reference", to: [{ type: targetType }], weak: true, readOnly: true, hidden: ({ value }) => !value }),
      defineField({
        name: "attachments",
        type: "array",
        readOnly: true,
        hidden: ({ value }) => !value,
        of: [
          {
            type: "object",
            name: "easySectionAttachment",
            fields: ["kind", "ref", "title", "path", "url"].map((name) => defineField({ name, type: "string" })),
            preview: { select: { title: "title", kind: "kind", path: "path" }, prepare: ({ title, kind, path }) => ({ title, subtitle: [kind, path].filter(Boolean).join(" · ") }) },
          },
        ],
      }),
      defineField({ name: "status", type: "string", readOnly: true }),
      defineField({ name: "error", type: "text", rows: 3, readOnly: true, hidden: ({ value }) => !value }),
      defineField({ name: "notes", type: "text", rows: 2, readOnly: true, hidden: ({ value }) => !value }),
      defineField({ name: "result", type: "reference", to: [{ type: targetType }], weak: true, readOnly: true }),
      defineField({ name: "model", type: "string", readOnly: true }),
      defineField({ name: "provider", type: "string", readOnly: true, hidden: true }),
      defineField({ name: "instance", type: "string", readOnly: true, hidden: true }),
      defineField({ name: "variant", type: "string", readOnly: true, hidden: true }),
      defineField({ name: "lintErrors", type: "number", readOnly: true }),
      defineField({ name: "lintWarnings", type: "number", readOnly: true }),
      defineField({
        name: "usage",
        type: "object",
        readOnly: true,
        fields: ["input", "output", "cacheRead", "cacheWrite", "cost", "steps"].map((name) => defineField({ name, type: "number" })),
      }),
      defineField({ name: "modelMs", title: "Model time (ms)", type: "number", readOnly: true }),
      defineField({ name: "totalMs", title: "Total time (ms)", type: "number", readOnly: true }),
      defineField({ name: "startedAt", type: "datetime", readOnly: true }),
      ...["html", "lint", "rounds", "retries"].map((name) => defineField({ name, type: "text", readOnly: true, hidden: true })),
    ],
    preview: {
      select: { brief: "brief", status: "status" },
      prepare: ({ brief, status }) => ({ title: String(brief ?? "").slice(0, 80) || "Empty prompt", subtitle: status ?? "queued" }),
    },
  });
}

export const designSystemType = defineType({
  name: DESIGN_SYSTEM_TYPE,
  title: "Section design system",
  type: "document",
  readOnly: true,
  fields: [
    defineField({ name: "project", type: "object", fields: ["name", "framework", "styling", "cms"].map((name) => defineField({ name, type: "string" })) }),
    defineField({ name: "rules", type: "text", rows: 20 }),
    defineField({ name: "wrapper", type: "text", rows: 3 }),
    defineField({ name: "copyLanguage", type: "string" }),
    defineField({ name: "themes", type: "array", of: [{ type: "string" }] }),
    defineField({ name: "richTextClass", type: "string" }),
    defineField({ name: "source", type: "object", fields: ["repository", "commit", "extractedAt", "extractor"].map((name) => defineField({ name, type: "string" })) }),
    ...["designCss", "shell", "previewHead"].map((name) => defineField({ name, type: "text", hidden: true })),
    defineField({ name: "examples", type: "array", hidden: true, of: [{ type: "object", fields: ["title", "basedOn", "html"].map((name) => defineField({ name, type: "text" })) }] }),
    defineField({ name: "files", type: "array", hidden: true, of: [{ type: "object", fields: ["path", "text"].map((name) => defineField({ name, type: "text" })) }] }),
    defineField({ name: "images", type: "array", hidden: true, of: [{ type: "object", fields: [defineField({ name: "url", type: "string" }), defineField({ name: "width", type: "number" }), defineField({ name: "height", type: "number" }), defineField({ name: "name", type: "string" }), defineField({ name: "alt", type: "string" })] }] }),
  ],
  preview: { select: { title: "project.name" }, prepare: ({ title }) => ({ title: title ?? "Section design system" }) },
});

export const minimalSectionType = (name: string) =>
  defineType({
    name,
    title: "Generated section",
    type: "document",
    readOnly: true,
    fields: [
      defineField({ name: "name", type: "string" }),
      defineField({ name: "version", type: "number" }),
      defineField({ name: "basedOn", title: "Based on", type: "reference", to: [{ type: name }], weak: true, hidden: ({ value }) => !value }),
      defineField({ name: "session", type: "string", hidden: true }),
      ...["html", "schema", "css", "shell"].map((field) => defineField({ name: field, type: "text", hidden: field !== "html" })),
    ],
  });
