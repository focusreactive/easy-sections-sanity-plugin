# Changelog

## 0.1.6

- Design system gate. Generate stays off in the Easy Sections tool and in the page builder's prompt box until the
  design system document has a colour palette (3 or more colour tokens), fonts and 2 or more basic elements (button,
  link, card and similar). The editor sees what is missing. The Function refuses a request with the same message.
- New exports: `checkDesignSystem`, `designSystemMessage`, `useDesignSystemGate`, `DesignSystemNotice`.
- Update an existing install: copy the package's `function/` into `sanity-functions/easy-sections/` and redeploy the
  Blueprint, and copy the setup skill's `GenerateSectionField.tsx` again. An older Function keeps working without the
  check.

## 0.1.5

- Sanity Studio 7 support (Studio 5, 6 and 7).
- Setup fixes from a check on `sanity-template-nextjs-clean`.
