// The Easy Sections tool: the home (new section and every generated section as a card) and the section editor at
// `/section/<id>` (also the target of the `easy-sections` intent, the page field's "Open in Easy Sections").

import { useCallback } from "react";
import { useRouter } from "sanity/router";

import { useDesignSystem, useRequests, useSections } from "./data";
import { Editor } from "./Editor";
import { Home } from "./Home";

export type ToolOptions = { apiVersion: string; targetType: string; instance?: string };

export function EasySectionsTool({ apiVersion, targetType, instance }: ToolOptions) {
  const router = useRouter();
  const sectionId = (router.state as { section?: string }).section ?? null;
  const [sections, sectionsLoaded] = useSections(apiVersion, targetType);
  const [requests, requestsLoaded] = useRequests(apiVersion, instance);
  const ds = useDesignSystem(apiVersion, instance);
  const open = useCallback((id: string) => router.navigate({ section: id }), [router]);
  const home = useCallback(() => router.navigate({}), [router]);

  return (
    <div data-easy-sections-tool style={{ height: "100%", overflow: "hidden" }}>
      {sectionId ? (
        <Editor
          key={sectionId}
          sectionId={sectionId}
          apiVersion={apiVersion}
          targetType={targetType}
          instance={instance}
          sections={sections}
          requests={requests}
          themes={ds.themes}
          onHome={home}
        />
      ) : (
        <Home
          apiVersion={apiVersion}
          instance={instance}
          sections={sections}
          requests={requests}
          loaded={sectionsLoaded && requestsLoaded}
          designSystem={ds.state}
          theme={ds.themes[0] ?? "light"}
          onOpen={open}
        />
      )}
    </div>
  );
}
