import { describe, expect, it } from 'vitest';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createIntelligenceFixtureAdapter } from './fixtures';
import { comparableEvaluations, filterSignals } from './model';

describe('intelligence fixture adapter', () => {
  it('resolves evidence from the matching News article and source records', async () => {
    const newsAdapter = createNewsFixtureAdapter();
    const feed = await newsAdapter.loadFeed();
    const result = await createIntelligenceFixtureAdapter(newsAdapter).loadSignals();
    expect(result.assets).toEqual(feed.assets);

    for (const signal of result.signals) {
      expect(feed.assets.some(asset => asset.id === signal.assetId)).toBe(true);
      for (const id of signal.articleIds) {
        const group = await newsAdapter.loadArticle(id);
        const article = group?.canonical;
        expect(article?.assetIds).toContain(signal.assetId);
        expect(Date.parse(article!.ingestedAt)).toBeLessThanOrEqual(Date.parse(signal.observedAt));
        expect(result.articles.find(evidence => evidence.id === id)).toMatchObject({
          href: `/news/${article?.id}`,
          title: article?.title,
          source: feed.sources.find(source => source.id === article?.sourceId)?.name,
          publishedAt: article?.publishedAt,
        });
      }
    }

    expect(result.articles.find(article => article.id === 'energy-import-cost-scenarios-wire')).toMatchObject({
      canonicalId: 'energy-import-cost-scenarios', href: '/news/energy-import-cost-scenarios',
    });
  });

  it('applies inclusive Pakistan-calendar date and asset/type filters together', async () => {
    const { signals } = await createIntelligenceFixtureAdapter(createNewsFixtureAdapter()).loadSignals();
    const filters = { kind: 'sentiment', assetId: 'SYS' } as const;
    expect(filterSignals(signals, { ...filters, from: '2026-12-10', to: '2026-12-10' }).map(signal => signal.id)).toEqual(['sys-sentiment']);
    expect(filterSignals(signals, { ...filters, to: '2026-12-09' })).toEqual([]);
    expect(filterSignals(signals, { from: '2026-12-11', to: '2026-12-10' })).toEqual([]);
  });

  it('links evaluation snapshots only to their corresponding completed runs', async () => {
    const { runs, evaluations } = await createIntelligenceFixtureAdapter(createNewsFixtureAdapter()).loadModels();
    expect(evaluations).toHaveLength(4);

    for (const evaluation of evaluations) {
      expect(runs.find(run => run.id === evaluation.runId)).toMatchObject({
        feature: evaluation.feature,
        modelVersion: evaluation.modelVersion,
        status: 'completed',
      });
    }

    const sentiment = evaluations.filter(evaluation => evaluation.feature === 'sentiment');
    expect(sentiment).toHaveLength(2);
    expect(sentiment[0]).toMatchObject({ period: sentiment[1]?.period, support: 180 });
    expect(sentiment[1]).toMatchObject({ support: 180 });
    const [selected, comparison] = sentiment;
    expect(comparableEvaluations(selected!, comparison!)).toBe(true);
    expect(comparableEvaluations(selected!, { ...comparison!, splitId: 'different-sample' })).toBe(false);
    expect(evaluations.find(evaluation => evaluation.feature === 'anomaly')?.metrics.map(metric => metric.name)).toEqual([
      'Incident recall', 'False alerts / symbol-week', 'PR-AUC',
    ]);
  });
});
