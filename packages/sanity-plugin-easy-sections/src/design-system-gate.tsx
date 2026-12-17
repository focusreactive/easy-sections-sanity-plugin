// The design system gate in the Studio: the tool's home and the page builder's prompt box turn Generate off and show
// what is missing until the design system document passes the checklist (`design-system-check.ts`).

import { Card, Stack, Text } from "@sanity/ui";

import { useSettings } from "./attachments";
import { useDesignSystem } from "./data";
import { designSystemMessage, type DesignSystemCheck } from "./design-system-check";

/** Whether Generate can start, and the checklist behind it. `ready` is false while checking. */
export function useDesignSystemGate() {
  const { apiVersion, instance } = useSettings();
  const ds = useDesignSystem(apiVersion, instance);
  return { ready: ds.state === "ok", state: ds.state, check: ds.check };
}

/** The editor-facing message when generation cannot start; nothing when it can or while checking. */
export function DesignSystemNotice({ check }: { check: DesignSystemCheck | null }) {
  const message = check ? designSystemMessage(check) : null;
  if (!check || !message) return null;
  const found = [
    ["Colours", check.palette.found],
    ["Fonts", check.fonts.found],
    ["Tokens", check.tokens.found],
    ["Elements", check.primitives.found],
  ] as const;
  return (
    <Card padding={3} radius={2} tone="caution" border data-easy-sections-design-system={check.status}>
      <Stack gap={3}>
        <Text size={1}>{message}</Text>
        {check.status === "thin" ? (
          <Text size={1} muted>
            Found: {found.map(([label, items]) => `${label.toLowerCase()}: ${items.length ? items.join(", ") : "none"}`).join("; ")}.
          </Text>
        ) : null}
      </Stack>
    </Card>
  );
}
