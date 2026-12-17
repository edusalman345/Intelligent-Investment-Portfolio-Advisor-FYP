import type { NewsAdapter, NewsArticleGroup, NewsAsset, NewsCollectionRun, NewsFeed, NewsSource } from './model';

const sources: readonly NewsSource[] = [
  { id: 'sample-market-desk', name: 'Sample Market Desk', description: 'Fictional PSX sector and company coverage.', health: 'ready' },
  { id: 'sample-economy-wire', name: 'Sample Economy Wire', description: 'Fictional domestic economic and market reporting.', health: 'degraded' },
  { id: 'sample-company-bulletin', name: 'Sample Company Bulletin', description: 'Fictional disclosure feed used to demonstrate an unavailable source.', health: 'unavailable' },
];

const assets: readonly NewsAsset[] = [
  { id: 'OGDC', symbol: 'OGDC', name: 'Oil & Gas Development Company Limited' },
  { id: 'PSO', symbol: 'PSO', name: 'Pakistan State Oil Company Limited' },
  { id: 'LUCK', symbol: 'LUCK', name: 'Lucky Cement Limited' },
  { id: 'HBL', symbol: 'HBL', name: 'Habib Bank Limited' },
  { id: 'SYS', symbol: 'SYS', name: 'Systems Limited' },
];

const groups: readonly NewsArticleGroup[] = [
  {
    canonical: {
      id: 'energy-import-cost-scenarios',
      title: 'Energy import-cost scenarios in a sample sector briefing',
      summary: 'A fictional briefing considers how different fuel import-cost assumptions could affect energy-sector planning in Pakistan. The example makes no claim about an actual company or market event.',
      category: 'Energy', categoryMethod: 'Preview editorial label',
      sourceId: 'sample-market-desk', assetIds: ['PSO', 'OGDC'],
      publishedAt: '2026-12-11T04:30:00.000Z', discoveredAt: '2026-12-11T04:45:00.000Z', ingestedAt: '2026-12-11T05:00:00.000Z',
    },
    duplicates: [{
      id: 'energy-import-cost-scenarios-wire',
      title: 'Sample energy briefing revisits import-cost scenarios',
      summary: 'A fictional wire item covers the same briefing from a different source.',
      category: 'Energy', categoryMethod: 'Preview editorial label',
      sourceId: 'sample-economy-wire', assetIds: ['PSO'],
      publishedAt: '2026-12-12T05:15:00.000Z', discoveredAt: '2026-12-12T05:25:00.000Z', ingestedAt: '2026-12-12T05:30:00.000Z',
    }],
  },
  {
    canonical: {
      id: 'bank-deposit-planning',
      title: 'Sample research note explores deposit planning',
      summary: 'A fictional research desk compares deposit assumptions to demonstrate the banking category and linked asset metadata.',
      category: 'Banking', categoryMethod: 'Preview editorial label',
      sourceId: 'sample-economy-wire', assetIds: ['HBL'],
      publishedAt: '2026-12-12T03:30:00.000Z', discoveredAt: '2026-12-12T03:45:00.000Z', ingestedAt: '2026-12-12T04:00:00.000Z',
    },
    duplicates: [],
  },
  {
    canonical: {
      id: 'cement-freight-cost-example',
      title: 'Fictional cement sector note compares freight costs',
      summary: 'A sample sector note models freight assumptions to demonstrate how an article can be tagged to a PSX-listed company without reporting a company disclosure.',
      category: 'Industrials', categoryMethod: 'Preview editorial label',
      sourceId: 'sample-market-desk', assetIds: ['LUCK'],
      publishedAt: '2026-12-10T08:00:00.000Z', discoveredAt: '2026-12-10T08:15:00.000Z', ingestedAt: '2026-12-10T08:20:00.000Z',
    },
    duplicates: [],
  },
  {
    canonical: {
      id: 'technology-metadata-example',
      title: 'Sample technology dispatch with an unknown publication date',
      summary: 'This fictional item demonstrates a record with discovery and ingestion timestamps and no verified publication time.',
      category: 'Uncategorized',
      sourceId: 'sample-market-desk', assetIds: ['SYS'],
      publishedAt: null, discoveredAt: '2026-12-09T19:10:00.000Z', ingestedAt: '2026-12-09T19:20:00.000Z',
    },
    duplicates: [],
  },
];

const feed: NewsFeed = { groups, sources, assets, categories: ['Banking', 'Energy', 'Industrials', 'Uncategorized'] };

const initialRuns: readonly NewsCollectionRun[] = [
  {
    id: 'fixture-run-003', sourceId: 'sample-company-bulletin', status: 'failed',
    startedAt: '2026-12-12T08:05:00.000Z', finishedAt: '2026-12-12T08:06:00.000Z',
    received: 0, accepted: 0, duplicates: 0, message: 'Sample bulletin is unavailable.',
  },
  {
    id: 'fixture-run-002', sourceId: 'sample-economy-wire', status: 'completed',
    startedAt: '2026-12-12T05:28:00.000Z', finishedAt: '2026-12-12T05:31:00.000Z',
    received: 2, accepted: 1, duplicates: 1, message: 'One source variant was grouped under existing coverage.',
  },
  {
    id: 'fixture-run-001', sourceId: 'sample-market-desk', status: 'completed',
    startedAt: '2026-12-11T04:56:00.000Z', finishedAt: '2026-12-11T05:01:00.000Z',
    received: 3, accepted: 3, duplicates: 0, message: null,
  },
];

export function createNewsFixtureAdapter(): NewsAdapter {
  const runs = [...initialRuns];
  return {
    async loadFeed() { return feed; },
    async loadArticle(id) {
      return groups.find(group => group.canonical.id === id || group.duplicates.some(article => article.id === id)) ?? null;
    },
    async loadOperations() { return { sources, runs: [...runs] }; },
    async requestCollection(sourceId) {
      const source = sources.find(candidate => candidate.id === sourceId);
      if (!source) throw new Error('Unknown sample source.');

      const failed = source.health === 'unavailable';
      const sourceItems = groups.flatMap(group => [group.canonical, ...group.duplicates])
        .filter(article => article.sourceId === sourceId);
      const received = failed ? 0 : sourceItems.length;
      const started = Date.UTC(2026, 11, 12, 9) + (runs.length - initialRuns.length) * 60_000;
      const run: NewsCollectionRun = {
        id: `fixture-run-${String(runs.length + 1).padStart(3, '0')}`,
        sourceId, status: failed ? 'failed' : 'completed',
        startedAt: new Date(started).toISOString(), finishedAt: new Date(started + 30_000).toISOString(),
        received, accepted: 0, duplicates: received,
        message: failed ? 'Sample bulletin is unavailable.' : 'All fetched sample items were already collected.',
      };
      runs.unshift(run);
      return run;
    },
  };
}
