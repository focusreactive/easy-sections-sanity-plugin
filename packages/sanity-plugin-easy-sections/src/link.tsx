import { Text } from "@sanity/ui";
import { IntentLink, useRouter } from "sanity/router";

/**
 * The Studio intent that opens a generated section in the Easy Sections tool: its preview with Refine ready, also
 * when no request in the tool made it. URL: `<studio base path>/intent/easy-sections/id=<section id>/`, which the Studio
 * resolves to the tool route `<studio base path>/easy-sections/section/<section id>`.
 */
export const EASY_SECTIONS_INTENT = "easy-sections";

/** The URL that opens the section in the Easy Sections tool, for the current Studio and workspace. Use inside Studio. */
export function useEasySectionsLink(sectionId?: string | null): string | null {
  const router = useRouter();
  return sectionId ? router.resolveIntentLink(EASY_SECTIONS_INTENT, { id: sectionId }) : null;
}

/** A link "Open in Easy Sections" to the section in the tool, for a page-builder field. */
export function OpenInEasySections({ sectionId, text = "Open in Easy Sections" }: { sectionId: string; text?: string }) {
  return (
    <Text size={1} data-easy-sections-open>
      <IntentLink intent={EASY_SECTIONS_INTENT} params={{ id: sectionId }}>
        {text}
      </IntentLink>
    </Text>
  );
}
