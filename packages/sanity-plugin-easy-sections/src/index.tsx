// @sanity/ui 4 ships its static styles as a stylesheet: import it, or the plugin's UI has no styles in a Studio that runs
// another @sanity/ui major (Studio 5 runs 3).
import "@sanity/ui/styles.css";
import { definePlugin } from "sanity";
import { route } from "sanity/router";

import { EasySectionsSettings, type AttachmentOptions } from "./attachments";
import { EasySectionsTool } from "./EasySectionsTool";
import { EASY_SECTIONS_INTENT } from "./link";
import { designSystemType, minimalSectionType, requestType } from "./schema";

function SectionsIcon() {
  return (
    <svg width="1em" height="1em" viewBox="0 0 25 25" fill="none" stroke="currentColor" strokeWidth={1.2}>
      <rect x="5.5" y="5.5" width="14" height="5" rx="1" />
      <rect x="5.5" y="13.5" width="6" height="6" rx="1" />
      <rect x="13.5" y="13.5" width="6" height="6" rx="1" />
    </svg>
  );
}

export type EasySectionsOptions = {
  targetType?: string;
  defineTargetType?: boolean;
  apiVersion?: string;
  instance?: string;
  /** Attachment pickers next to the prompt (images, documents, links, reference sections); false hides them. */
  attachments?: AttachmentOptions | false;
};

export const easySections = definePlugin<EasySectionsOptions | void>((options) => {
  const targetType = options?.targetType ?? "generatedSection";
  const apiVersion = options?.apiVersion ?? "2025-01-01";
  const settings = { apiVersion, targetType, instance: options?.instance, attachments: options?.attachments ?? {} };
  return {
    name: "sanity-plugin-easy-sections",
    schema: { types: [requestType(targetType), designSystemType, ...(options?.defineTargetType ? [minimalSectionType(targetType)] : [])] },
    studio: {
      components: {
        layout: (props) => <EasySectionsSettings value={settings}>{props.renderDefault(props)}</EasySectionsSettings>,
      },
    },
    tools: [
      {
        name: "easy-sections",
        title: "Easy Sections",
        icon: SectionsIcon,
        // `/section/<id>` opens a generated section (the "Open in Easy Sections" link from a page field).
        router: route.create("/", [route.create("/section/:section")]),
        canHandleIntent: (intent) => intent === EASY_SECTIONS_INTENT,
        getIntentState: (_intent, params) => ({ section: params.id }),
        component: () => <EasySectionsTool apiVersion={apiVersion} targetType={targetType} instance={options?.instance} />,
      },
    ],
  };
});

export { previewDocument } from "./preview";
export { ATTACHMENT_LIMITS, AttachmentChips, AttachmentsInput, attachmentSummary, type AttachmentKind, type AttachmentOptions, type EasySectionAttachment } from "./attachments";
export { DESIGN_SYSTEM_ID, DESIGN_SYSTEM_TYPE, REQUEST_TYPE } from "./schema";
export { checkDesignSystem, designSystemMessage, type DesignSystemCheck } from "./design-system-check";
export { DesignSystemNotice, useDesignSystemGate } from "./design-system-gate";
export { EASY_SECTIONS_INTENT, OpenInEasySections, useEasySectionsLink } from "./link";
