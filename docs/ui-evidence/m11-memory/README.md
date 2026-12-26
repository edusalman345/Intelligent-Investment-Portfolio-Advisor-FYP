# M11 Event Memory Monitoring UI evidence

All captures use a synthetic signed-in account and PSX sample evidence.
Desktop captures use a 1440 × 1000 viewport. Mobile captures use 390 × 844.

| Feature | UI evidence |
| --- | --- |
| MEM-01 · Future event saving | [Saved events, scheduling and monitoring preferences](memory-saved-desktop.png) |
| MEM-02 · Company monitoring | [PSO monitor and matched developments](memory-companies-desktop.png) |
| MEM-03 · Topic monitoring | [Keyword and matching energy briefing](memory-topics-desktop.png) |
| MEM-04 · Event timelines | [Company timeline on desktop](memory-timeline-desktop.png) · [Timeline on mobile](memory-timeline-mobile.png) |
| MEM-05 · Emerging themes | [News and market evidence groups on desktop](memory-themes-desktop.png) · [Theme evidence on mobile](memory-themes-mobile.png) |

Set `IIPA_M11_SCREENSHOTS=1` to regenerate these captures with the
[Event Memory Playwright specification](../../../tests/e2e/memory.spec.ts).
