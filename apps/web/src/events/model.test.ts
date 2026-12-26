import { describe, expect, it } from 'vitest';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createEventFixtureAdapter } from './fixtures';
import { filterEvents } from './model';

async function loadFixtures() {
  const news = createNewsFixtureAdapter();
  const intelligence = createIntelligenceFixtureAdapter(news);
  const dataset = await createEventFixtureAdapter(intelligence).loadEvents();
  return { dataset, news, intelligence };
}

describe('event fixture evidence', () => {
  it('resolves event, factor and timeline references to the original news and intelligence evidence', async () => {
    const { dataset, news, intelligence } = await loadFixtures();
    const feed = await news.loadFeed();
    const intelligenceData = await intelligence.loadSignals();
    expect(dataset.articles).toEqual(intelligenceData.articles);
    expect(dataset.assets).toEqual(feed.assets);
    expect(dataset.signals.find(({ id }) => id === 'pso-sentiment')).toMatchObject({
      href: '/intelligence/sentiment?signal=pso-sentiment',
      articleIds: ['energy-import-cost-scenarios'],
    });
    expect(dataset.articles.find(({ id }) => id === 'energy-import-cost-scenarios-wire')).toMatchObject({
      href: '/news/energy-import-cost-scenarios',
      canonicalId: 'energy-import-cost-scenarios',
    });
    const evidenceIds = {
      article: new Set(dataset.articles.map(({ id }) => id)),
      observation: new Set(dataset.observations.map(({ id }) => id)),
      signal: new Set(dataset.signals.map(({ id }) => id)),
    };
    for (const record of [...dataset.events, ...dataset.relations]) {
      const evidence = 'significance' in record
        ? [...record.evidence, ...record.significance.factors.flatMap(factor => factor.evidence)]
        : record.evidence;
      for (const ref of evidence) expect(evidenceIds[ref.kind].has(ref.id)).toBe(true);
    }
    const observation = dataset.observations[0];
    const sourceSignal = intelligenceData.signals.find(({ id }) => id === 'pso-volume-anomaly');
    expect(sourceSignal?.kind).toBe('anomaly');
    if (sourceSignal?.kind !== 'anomaly') throw new Error('Expected the original volume anomaly fixture.');
    expect(observation).toMatchObject({
      value: sourceSignal.observed,
      source: sourceSignal.marketEvidence[0]?.source,
      observedAt: sourceSignal.marketEvidence[0]?.asOf,
    });
  });

  it('keeps evidence available at the recorded detection and assessment cutoffs', async () => {
    const { dataset, news } = await loadFixtures();
    const feed = await news.loadFeed();
    const articles = feed.groups.flatMap(({ canonical, duplicates }) => [canonical, ...duplicates]);
    const evidenceTime = {
      article: new Map(articles.map(article => [article.id, article.ingestedAt])),
      observation: new Map(dataset.observations.map(item => [item.id, item.observedAt])),
      signal: new Map(dataset.signals.map(item => [item.id, item.observedAt])),
    };
    for (const event of dataset.events) {
      if (event.occurredAt) expect(Date.parse(event.occurredAt)).toBeLessThanOrEqual(Date.parse(event.detectedAt));
      for (const ref of event.evidence) {
        expect(Date.parse(evidenceTime[ref.kind].get(ref.id) ?? '')).toBeLessThanOrEqual(Date.parse(event.detectedAt));
        if (ref.kind === 'article' && ref.excerpt) {
          expect(articles.find(article => article.id === ref.id)?.title).toContain(ref.excerpt);
        }
      }
      expect(new Set(event.significance.factors.map(factor => factor.name)).size).toBe(5);
      if (event.significance.assessedAt) {
        for (const ref of event.significance.factors.flatMap(factor => factor.evidence)) {
          expect(Date.parse(evidenceTime[ref.kind].get(ref.id) ?? '')).toBeLessThanOrEqual(Date.parse(event.significance.assessedAt));
        }
      }
    }
  });

  it('preserves stable entity and event relations, with ambiguity excluded from mapped assets', async () => {
    const { dataset } = await loadFixtures();
    const eventIds = new Set(dataset.events.map(event => event.id));
    const assetIds = new Set(dataset.assets.map(asset => asset.id));
    const entityIds = new Set(dataset.entities.map(entity => entity.id));
    expect(eventIds.size).toBe(dataset.events.length);
    expect(entityIds.size).toBe(dataset.entities.length);
    expect(dataset.events.find(event => event.id === 'technology-dispatch')).toMatchObject({
      assetIds: [], classifications: [], status: 'insufficient',
    });
    expect(dataset.entities.find(entity => entity.id === 'technology-company-candidate')).toMatchObject({
      assetId: null, candidateAssetIds: ['SYS'], status: 'ambiguous',
    });
    expect(dataset.entities.find(entity => entity.id === 'technology-subject')).toMatchObject({
      assetId: null, candidateAssetIds: [], status: 'unresolved',
    });
    for (const event of dataset.events) {
      expect(event.entityIds.every(id => entityIds.has(id))).toBe(true);
      expect(event.assetIds.every(id => assetIds.has(id))).toBe(true);
    }
    const pairs = new Set<string>();
    const visited = new Set<string>();
    const onPath = new Set<string>();
    function visit(id: string) {
      expect(onPath.has(id)).toBe(false);
      if (visited.has(id)) return;
      onPath.add(id);
      for (const relation of dataset.relations.filter(link => link.fromEventId === id)) visit(relation.toEventId);
      onPath.delete(id);
      visited.add(id);
    }
    for (const relation of dataset.relations) {
      expect(eventIds.has(relation.fromEventId)).toBe(true);
      expect(eventIds.has(relation.toEventId)).toBe(true);
      expect(relation.fromEventId).not.toBe(relation.toEventId);
      const key = [relation.fromEventId, relation.toEventId].sort().join('|');
      expect(pairs.has(key)).toBe(false);
      pairs.add(key);
    }
    for (const id of eventIds) visit(id);
  });

  it('combines event filters and uses Pakistan-local occurrence dates', async () => {
    const { dataset } = await loadFixtures();
    const matches = filterEvents(dataset, {
      query: '  IMPORT-COST ', assetId: 'PSO', companyId: 'company-ogdc',
      from: '2026-12-11', to: '2026-12-11', type: 'Sector development', significance: 'Moderate',
    });
    expect(matches.map(({ id }) => id)).toEqual(['energy-briefing']);
    expect(filterEvents(dataset, { type: 'Unclassified', significance: 'Unassessed' }).map(({ id }) => id)).toContain('technology-dispatch');
    expect(filterEvents(dataset, { type: 'Unclassified', from: '2026-12-09' })).toEqual([]);
    expect(filterEvents(dataset, { from: '2026-12-12', to: '2026-12-11' })).toEqual([]);
    const energy = matches[0]!;
    const nearMidnight = { ...dataset, events: [{ ...energy, occurredAt: '2026-12-10T19:15:00Z' }] };
    expect(filterEvents(nearMidnight, { to: '2026-12-10' })).toEqual([]);
    expect(filterEvents(nearMidnight, { from: '2026-12-11', to: '2026-12-11' })).toHaveLength(1);
  });
});
