export const SLOT_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 1 1' preserveAspectRatio='none'%3E%3Crect width='1' height='1' fill='%23cfd3d8'/%3E%3C/svg%3E";

export type SectionDoc = { _id?: string; name?: string | null; html?: string | null; css?: string | null; shell?: string | null };

export function previewDocument(doc: SectionDoc, theme: "light" | "dark"): string | null {
  if (!doc.html || !doc.shell) return null;
  const html = doc.html.replace(/<img\b(?![^>]*\ssrc=)([^>]*\bdata-slot\b[^>]*)>/gi, `<img src="${SLOT_PLACEHOLDER}"$1>`);
  return doc.shell
    .replace(/<link rel="stylesheet" href="@@CSS@@">/, () => `<style>${doc.css ?? ""}</style>`)
    .replaceAll("@@THEME@@", theme)
    .replace("@@SECTION@@", () => html);
}
