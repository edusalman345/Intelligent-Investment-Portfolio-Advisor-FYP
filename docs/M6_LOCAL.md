# Financial event evidence on localhost

Use the existing combined development mode in [news sources](NEWS_SOURCES.md)
and the administrator model configuration in [M4 operations](M4_LOCAL.md).
No package changes. The new detector runs after scoring during startup,
scheduled collection and administrator replay. It reads the enriched
canonical feed. The existing event tables hold evidence and versioned
records. Only current relations with both endpoints visible are returned.

Reference documents must match the reviewed catalog. Unknown or modified
entries cannot establish a fact. The financial rules distinguish declaration
from payment, clearance from execution, and a nomination from appointment.
World Bank project decisions include economic classification. A government
news release establishes reporting only. A speech listing alone is insufficient.

The priority rubric lists category, scope and evidence contributions. A
digest-matched fpb-v1 directional classification at confidence of at least
75 percent can add five points. This is a heuristic. No independent accuracy
or impact measure is implied. Without a verified occurrence session no
market points are assigned. Only the existing authorized reader can view
separate historical activity on company pages. No archive data goes into
the event database. Same-company links need compatible reporting periods,
subjects and dates. Statement series and related project topics are context,
never evidence of a causal effect.

## Private review and recovery

Run python -B tools/event-review.py <private-feed.json> <new-private-directory>
on a frozen M5 public response. The existing local packet contains a blind
sample of 24 items and 24 pairs with review instructions. It includes
deliberately similar cases. Keep the approved feed and all review files
private. Preserve original row IDs. Do not calculate accuracy before
independent review. The [sentiment](SENTIMENT_EVALUATION.md) and
[financial news](NEWS_EVALUATION.md) reviews have separate instructions.

To revert, stop collection, restore forest-only selection if needed, and
restart the previous revision with its previous configuration. That
detector rebuilds its own supported events on collection. Preserve the
additive tables, original database backup and restricted model artifacts.
