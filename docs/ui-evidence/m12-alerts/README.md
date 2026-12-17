# M12 Intelligent Alerts Assistant UI evidence

All captures use a synthetic signed-in account and development-only PSX fixtures.
Desktop viewports are 1440 × 1000 and mobile viewports are 390 × 844.

| Feature | UI evidence |
| --- | --- |
| ALERT-01 · Personalized alerts | [Inbox and filters on desktop](alerts-inbox-desktop.png) · [Inbox on mobile](alerts-inbox-mobile.png) |
| ALERT-02 · Alert prioritization | [Priority factors, equal priority and unavailable assessments](alerts-priorities-desktop.png) |
| ALERT-03 · Evidence-based explanations | [Evidence-backed alert detail](alerts-detail-desktop.png) · [Conflicting event evidence](alerts-conflict-desktop.png) · [Insufficient evidence](alerts-insufficient-desktop.png) |
| ALERT-04 · Natural-language assistant | [Simulated conversation with citations on desktop](alerts-assistant-desktop.png) · [Conversation on mobile](alerts-assistant-mobile.png) |
| ALERT-05 · Alert history | [Filtered alert history with locally dismissed and archived alerts](alerts-history-desktop.png) |

Set `IIPA_M12_SCREENSHOTS=1` to regenerate the captures with the
[Alerts Assistant Playwright specification](../../../tests/e2e/alerts.spec.ts).
