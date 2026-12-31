import { describe, expect, it } from 'vitest';
import { createNewsFixtureAdapter } from './fixtures';
import { emptyNewsFilters, filterNews, newsDate } from './model';

describe('news frontend data', () => {
  it('filters verified source dates independently of an unknown publication time',async()=>{
    const {groups}=await createNewsFixtureAdapter().loadFeed();
    const article={...groups[0]!.canonical,sourceDate:'2026-10-23',publishedAt:null};
    expect(newsDate(article,'source')).toBe('2026-10-23');
    expect(newsDate(article,'published')).toBeNull();
  });

  it('preserves canonical groups when one source variant satisfies all filters', async () => {
    const { groups } = await createNewsFixtureAdapter().loadFeed();
    const filters = { ...emptyNewsFilters, category: 'Energy', sourceId: 'sample-economy-wire', assetId: 'PSO', from: '2026-12-12', to: '2026-12-12' };
    const matches = filterNews(groups, filters);

    expect(matches.map(group => group.canonical.id)).toEqual(['energy-import-cost-scenarios']);
    expect(matches[0]?.duplicates).toHaveLength(1);
    expect(filterNews(groups, { ...filters, assetId: 'OGDC' })).toEqual([]);
    expect(filterNews(groups, { ...filters, from: '2026-12-13' })).toEqual([]);
  });

  it('filters inclusive Pakistan calendar dates and keeps unknown publication timestamps distinct', async () => {
    const { groups } = await createNewsFixtureAdapter().loadFeed();
    const filters = { ...emptyNewsFilters, from: '2026-12-10', to: '2026-12-10', assetId: 'SYS' };
    const matches = filterNews(groups, filters);

    expect(matches.map(group => group.canonical.id)).toEqual(['technology-metadata-example']);
    expect(matches[0]?.canonical.publishedAt).toBeNull();
    expect(filterNews(groups, { ...filters, dateBasis: 'published' })).toEqual([]);
    expect(newsDate(matches[0]!.canonical)).toBe('2026-12-10');
  });

  it('looks up either a canonical or duplicate identifier and reports a missing record', async () => {
    const adapter = createNewsFixtureAdapter();
    const canonical = await adapter.loadArticle('energy-import-cost-scenarios');
    expect(canonical?.duplicates).toHaveLength(1);
    expect(await adapter.loadArticle('energy-import-cost-scenarios-wire')).toEqual(canonical);
    expect(await adapter.loadArticle('missing')).toBeNull();
  });

  it('does not match malformed adapter timestamps in a date range', async () => {
    const { groups: [sample] } = await createNewsFixtureAdapter().loadFeed();
    const canonical = { ...sample!.canonical, ingestedAt: 'invalid timestamp' };
    const groups = [{ canonical, duplicates: [] }];
    expect(newsDate(canonical)).toBeNull();
    expect(filterNews(groups, { ...emptyNewsFilters, from: '2026-12-01' })).toEqual([]);
    expect(filterNews(groups, emptyNewsFilters)).toEqual(groups);
  });

  it('keeps simulated collection deterministic, instance-local and idempotent for the feed', async () => {
    const adapter = createNewsFixtureAdapter();
    const initial = await adapter.loadOperations();
    const feed = await adapter.loadFeed();

    const run = await adapter.requestCollection('sample-market-desk');
    expect(run).toMatchObject({ id: 'fixture-run-004', status: 'completed', received: 3, accepted: 0, duplicates: 3 });
    expect(await adapter.requestCollection('sample-company-bulletin')).toMatchObject({ id: 'fixture-run-005', status: 'failed', received: 0 });
    await expect(adapter.requestCollection('missing')).rejects.toThrow('Unknown sample source.');
    expect((await adapter.loadOperations()).runs.slice(2)).toEqual(initial.runs);
    expect(await createNewsFixtureAdapter().loadOperations()).toEqual(initial);
    expect(await adapter.loadFeed()).toEqual(feed);
  });
});

it('uses attributed update and approval dates separately from ingestion and publication',async ()=>{
  const example = (await createNewsFixtureAdapter().loadFeed()).groups[0]!.canonical;
  const uk = {...example,sourceId:'gov-uk-pk',publishedAt:null,
    summary:'GOV.UK public timestamp 2026-01-10T20:05:00Z. Contains public sector information.'};
  expect(newsDate(uk,'source')).toBe('2026-01-11');
  expect(newsDate(uk,'published')).toBeNull();
  expect(newsDate({...uk,sourceId:'world-bank-pk',summary:'On 2025-02-13, the World Bank approved project financing.'},'source')).toBe('2025-02-13');
  expect(newsDate({...uk,summary:'Date unavailable'},'source')).toBeNull();
});
