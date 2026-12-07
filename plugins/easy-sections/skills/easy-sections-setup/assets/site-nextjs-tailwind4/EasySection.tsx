type EasySectionProps = {
  section?: { html?: string | null } | null;
};

export function EasySection({ section }: EasySectionProps) {
  if (!section?.html) return null;
  return <div data-easy-section dangerouslySetInnerHTML={{ __html: section.html }} />;
}

export const EASY_SECTION_PROJECTION = `section->{ _id, name, html }`;
