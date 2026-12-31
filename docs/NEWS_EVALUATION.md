# Independent M5 review

Use Python 3.11+ and the standard library. Keep the authenticated public-mode
GET /api/v1/news response locally in a private folder outside Git. Save only
the response JSON envelope with data.synthetic false and data.groups. Never
include cookies or request headers. Record the collection date and Git revision.

```powershell
python -B tools/news-evaluation.py prepare <private-feed.json> <new-private-folder>
python -B tools/news-evaluation.py score <private-folder>
```

Replace the placeholders with local paths. Run prepare once before review.
Keep frozen.json and the feed private from reviewers. The snapshot stores
the evidence and predictions, so scoring needs no live service. Only give
the authorized independent reviewer local access to categories.csv and
pairs.csv. Do not publish the files. Use a CSV editor that preserves UTF-8,
text and timestamps. Fill only label, one value per row, before running score.

## Annotation guide

Choose the primary development described by the evidence. If a report covers
both earnings and a payout, choose the focus of its headline.

- Corporate announcements covers deals, appointments and company actions.
- Earnings and financial results covers reported financial performance.
- Dividends covers payouts and distributions.
- Monetary policy covers central bank policy decisions and policy guidance.
- Economic developments covers macroeconomic and development finance news.
- Commodity and sector developments covers industry or commodity developments.
- Regulatory developments covers regulatory rulings, rules and enforcement.
- Unknown applies if evidence is insufficient to identify a primary category.

Use the exact category name before "covers" or "applies". For each pair use
yes only for reports of the same development. Check the issuer, period, action
and facts. A shared industry, issuer or topic alone is insufficient. Use no
for different developments. Keep unresolved pairs blank until adjudicated.
Document reviewer independence and the review date separately.

## Interpretation

Up to 24 articles are drawn in a reproducible round-robin across sources.
Up to 24 pairs come from at most 96 source-balanced articles. Selection mixes
similar cross-source titles, other close titles and shuffled pairs using word
overlap independent of the feed's predictions. A difficult candidate is not a
known positive or negative. The duplicate prediction is shared canonical group
membership. Replayed IDs already suppressed by ingestion are absent.

Score rejects missing labels, repeated cases and changed evidence. It reports
category accuracy and pairwise precision and recall as fractions with counts.
A zero denominator gives null. Seek independently reviewed positives if recall
is undefined. This small, targeted sample describes only the reviewed cases.
It cannot establish population accuracy or verify reviewer independence.
Keep future tuning separate from held-out evaluation.
