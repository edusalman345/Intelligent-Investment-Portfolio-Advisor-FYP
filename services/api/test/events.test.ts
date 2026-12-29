import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle, NewsFeed } from '@ifms/contracts';
import { detectEvents, relateEvents } from '../src/events-detect.js';
import { assets } from '../src/news-feed.js';

const when = '2026-12-18T02:00:00Z';
function story(id: string, summary: string): NewsArticle {
  return {
    id, summary, title: 'Synthetic example', assetIds: [], sourceId: 'test', category: 'Uncategorized',
    publishedAt: when, ingestedAt: when, discoveredAt: when,
  };
}
function feed(...articles: NewsArticle[]): NewsFeed {
  return { synthetic: true, assets, categories: [], sources: [], groups: articles.map(canonical => ({ canonical, duplicates: [] })) };
}

test('M6 detects separate assertions once with exact offsets and abstains on opinions and unknown types', () => {
  const item = story('a', 'PSO announced a dividend and reported a 15% profit increase.');
  const records = detectEvents(feed(item, story('b', 'Analysts forecast PSO would report a profit.'), story('c', 'HBL issued a statement.')), when);
  assert.equal(records.length, 3);
  for (const { event } of records.slice(0, 2)) {
    const ref = event.evidence[0]!;
    const span = ref.trigger!;
    assert.equal(item[span.field].slice(span.start, span.end), ref.excerpt);
    assert.deepEqual(event.assetIds, ['PSO']);
    assert.equal(event.classifications[0]?.label, 'Company development');
  }
  assert.equal(records[0]?.event.significance.score, .5);
  assert.equal(records[1]?.event.significance.score, .55);
  const decimal = detectEvents(feed(story('d','HBL reported a 4.5% profit decline.')),when);
  assert.equal(decimal[0]?.event.significance.factors.find(f => f.name === 'Magnitude')?.assessment, '4.5% (+10 points)');
  assert.equal(records[2]?.event.status, 'insufficient');
  assert.deepEqual(records[2]?.event.classifications, []);
  assert.equal(records[2]?.event.significance.score, null);
});

test('M6 resolves issuer and macro aliases without guessing unknown or ambiguous names', () => {
  const records = detectEvents(feed(
    story('a', 'State Bank of Pakistan raised the policy rate by 50 basis points.'),
    story('b', 'Acme Limited reported a loss.'), story('c', 'Systems reported a loss.'),
  ), when);
  assert.deepEqual(records[0]?.event.entityIds, ['SBP', 'rate']);
  assert.equal(records[0]?.event.significance.score, .8);
  assert.equal(records[1]?.entities[0]?.status, 'unresolved');
  assert.equal(records[2]?.entities[0]?.status, 'ambiguous');
  assert.deepEqual(records[2]?.event.assetIds, []);
});

test('M6 excludes future evidence, repeated coverage, distant or unrelated links and inverse pairs', () => {
  const articles = [
    story('a', 'PSO signed a supply agreement.'), story('b', 'PSO reported a profit.'),
    story('c', 'HBL reported a loss.'), { ...story('d', 'PSO cut its dividend.'), publishedAt: '2026-09-02T00:00:00Z' },
  ];
  const source = feed(...articles);
  const future = { ...articles[0]!, id: 'e', ingestedAt: '2027-01-01T00:00:00Z' };
  assert.deepEqual(detectEvents(feed(future), when), []);
  const records = detectEvents({ ...source, groups: source.groups.map(group => ({ ...group, duplicates: [future] })) }, when);
  assert.equal(records.length, 4);
  assert.equal(records[0]?.event.classifications.length, 2);
  assert.equal(records[0]?.event.evidence.length, 1);
  const links = relateEvents(records.map(row => row.event), articles);
  assert.equal(links.length, 1);
  assert.equal(links[0]?.type, 'Shared entity');
  assert.equal(links[0]?.evidence.length, 2);
  assert.throws(() => detectEvents({ ...source, synthetic: false }, when));
});

test('project links use board dates, never common ingestion time or invented ticker matches', () => {
  const articles = ['2024-01-01', '2024-01-31', '2024-04-01'].map((day, i) => ({
    ...story('wb-' + i, 'On ' + day + ', the World Bank approved project financing in Pakistan.'),
    publishedAt: null, sourceId: 'world-bank-pk',
  }));
  const rows = detectEvents({ ...feed(...articles), synthetic: false, assets: [] }, when);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0]?.event.assetIds, []);
  assert.deepEqual(rows[0]?.event.entityIds, ['world-bank']);
  assert.equal(rows[0]?.event.occurredAt, '2024-01-01');
  assert.equal(rows[0]?.event.classifications[0]?.label, 'Development finance');
  assert.equal(relateEvents(rows.map(row => row.event), articles).length, 1);
});

test('GOV.UK classification identifies the announcement only, with no date or issuer inference', () => {
  const article = {
    ...story('uk-test', 'The UK government issued a financial news update about Pakistan.'),
    title: 'PSO reported a profit.', publishedAt: null, sourceId: 'gov-uk-pk',
  };
  const rows = detectEvents({ ...feed(article), synthetic: false, assets: [] }, when);
  assert.equal(rows.length, 1);
  const event = rows[0]!.event;
  assert.equal(event.occurredAt, null);
  assert.deepEqual(event.assetIds, []);
  assert.deepEqual(event.entityIds, ['uk-government']);
  assert.equal(event.classifications[0]?.label, 'Public announcement');
  assert.equal(event.evidence[0]?.trigger?.field, 'summary');
  assert.match(event.significance.factors[0]?.assessment ?? '', /GOV.UK/);
});
