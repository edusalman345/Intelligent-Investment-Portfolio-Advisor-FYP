# M6 Event Detection screenshot coverage

The screenshots show the protected development preview with deterministic
synthetic data. Dates use Pakistan Standard Time. Scores, confidence values and
event relationships are simulated.

| Approved feature | Screenshot evidence | What to verify |
| --- | --- | --- |
| EVENT-01 Event identification | [Overview](events-overview-desktop.png), [feed](events-feed-desktop.png), [event detail](event-detail-desktop.png) | Recent PSX-related event records, filters, supporting M5 articles and M4 signals, and recorded occurrence and detection times. |
| EVENT-02 Event classification | [Overview](events-overview-desktop.png), [event detail](event-detail-desktop.png) | Classification counts, event labels, method, version and confidence. |
| EVENT-03 Entity identification | [Event detail](event-detail-desktop.png), [entity uncertainty](event-entities-desktop.png) | Resolved company and PSX asset mapping, ambiguous and unresolved mentions, and uncertainty without forced matches. |
| EVENT-04 Event significance | [Significance assessment](event-significance-desktop.png) | Simulated assessment and confidence, rubric version, documented factors, evidence and unavailable inputs. |
| EVENT-05 Related event detection | [Related events timeline](event-timeline-desktop.png), [event detail](event-detail-desktop.png) | Time-ordered developments with relationship type, confidence, evidence and event links. |

[Mobile event detail](event-detail-mobile.png) shows the same information and
section navigation on a 390-pixel viewport.

The focused Playwright spec is [tests/e2e/events.spec.ts](../../../tests/e2e/events.spec.ts).
Set `IIPA_M6_SCREENSHOTS=1` for evidence capture during the existing browser test workflow.
