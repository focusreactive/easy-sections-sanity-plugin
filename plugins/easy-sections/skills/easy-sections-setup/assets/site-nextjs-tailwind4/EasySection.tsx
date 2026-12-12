// Easy Sections: renders a generated section with the page's values in its named fields (`fill-section.ts`).
// A server component: no client JavaScript. Wrap it in the project's own section wrapper, as other sections are.
import { stegaClean } from "@sanity/client/stega";

import { fillValuesOf, type EasySectionData } from "./easy-section-data";
import { fillSection } from "./fill-section";

export function EasySection({ data }: { data: EasySectionData }) {
  // In draft and Presentation mode strings carry invisible stega characters; they break markup, names and URLs.
  const { section, values } = stegaClean({ section: data.section, values: data.values });
  if (!section?.html) return null;
  return <div data-easy-section dangerouslySetInnerHTML={{ __html: fillSection(section.html, fillValuesOf(values)) }} />;
}
