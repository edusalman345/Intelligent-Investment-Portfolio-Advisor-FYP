# UI/UX design summary

## Responsive visual system

IIPA uses an established forest-green and neutral visual identity, light workspaces, bordered panels, tables, metric cards, clear status indicators and a consistent page-heading hierarchy. The shared styles in [styles.css](../../apps/web/src/styles.css) and the [foundation primitives](../../apps/web/src/foundation/Primitives.tsx) support a common visual vocabulary. Module-level styles handle their own data layouts using the common type scale.

The typography changes respond directly to the earlier university panel feedback about small text. Controls, financial information and supporting context use these representative values at the normal 16px root size.

| Design element | Representative previous size | Updated size |
| --- | ---: | ---: |
| Body text | Inherited 16px with many local 10–13px overrides | 16px and 1.55 body line height |
| Page heading | 31px desktop, 27px mobile | 32px desktop, 28px at narrow mobile widths |
| Section heading | 13–14px | 22px |
| Card title | Approximately 14.4px | 18px |
| Navigation and controls | 10–13px | 16px |
| Financial table values | 10px | 16px |
| Table headings and supporting text | 7–10px | 14px |
| Chart ticks, legends and tooltips | 11–12px | 14px |
| Warnings and validation | 12px | 16px |

The new relative font scale uses semantic CSS variables: body, caption, table, card, section and page. Line heights, wrap behavior and spacing keep dense data readable. The chart configuration shares 14px defaults and reduces crowded date ticks while preserving the underlying data and detail tables. Darkened foreground shades improve selected warning and inactive-state contrast within the existing color families.

Responsive screens use an independently scrollable sidebar, wrapping card headings and control groups, smaller-column layouts and locally scrollable financial tables. The mobile drawer supports Escape, close controls and focus restoration. Text and charts are demonstrated using updated [mobile captures](SCREENSHOT_CATALOG.md), and the [QA report](QA_REPORT.md) documents 125% and 200% browser zoom.

## Navigation and evidence relationships

The protected Modules directory groups the interfaces into Workspace, Research and intelligence, Portfolio analytics, and Monitoring and alerts. It supports all 12 module designs. M4–M12 entry points are development-only and require a signed-in workspace. Administrative screens in the working application and relevant previews retain their role boundaries.

| Journey | Implemented navigation |
| --- | --- |
| News, Intelligence and Events | Modules links open each view. M4/M6 cite M5 canonical article records, and M6 links compatible M4 signal evidence. |
| Events and Impact Relevance | Event detail links to the exact M7 event; the M7 preview can select sample portfolios. |
| Portfolio and Risk | Modules opens the M8 preview; M8 offers supporting M2/M7 links. Working M2 portfolios do not transfer real holdings to the risk fixture. |
| Asset History and Forecasting | M9 links earlier sample market history. Working M3 → M9 uses the catalog. |
| Portfolio/Risk and Scenario Analysis | M10 links the working portfolio area and compatible sample M8/M7 evidence. Forward entry is through Modules. |
| Events and Event Memory Monitoring | M11 timelines link M6 and M7 evidence; Modules provides the forward entry point. |
| Monitoring/Relevance and Alerts | M12 references exact M11 monitoring records and M7 evidence. Modules provides access from those previews. |
| Alerts and Assistant | M12 tabs connect the inbox, ordering, detail, scripted conversation and local read/dismiss history. |

These links support inspecting stored or fixture evidence and moving between related screens. A future backend may connect workflows and real identifiers through further approved integration.

## Frontend architecture

- React/TypeScript with Vite and React Router provides application layout and routes.
- Shared UI components provide panels, form fields, filters, status indicators, dialogs and evidence links.
- Chart.js supplies available market charts and fixture analytics.
- The Express API and PostgreSQL underpin the M1–M3 integrated functionality.
- Typed fixture adapters supply M4–M12 previews. Their lazy entry points and fixtures are gated by Vite development mode.
- Existing session, ownership, role, CSRF and provenance boundaries govern working application functionality. Simulated preview states reset locally according to their design.

The [frontend handoff](../FRONTEND_HANDOFF.md) records operational details. The [QA report](QA_REPORT.md) gives the exact test outcomes, accessibility limits, known issues and revision-qualified screenshot evidence. This is a scoped refinement of the design system in response to user and university feedback.
