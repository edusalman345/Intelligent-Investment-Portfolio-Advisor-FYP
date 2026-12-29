import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categorize, nearDuplicate, readBatch } from '../src/news-feed.js';

test('source adapter rejects malformed records and suppresses unapproved fields', async () => {
  const id = 'sample-market-desk';
  const report = (await readBatch(id)).items![0]!;
  for (const invalid of [{ url: 'https://example.test' }, { id: '' }, { assetIds: ['UNKNOWN'] },
    { publishedAt: '2027-01-01T00:00:00Z' }, { discoveredAt: 'invalid' }]) {
    const response = await readBatch(id, async () => ({ status: 200, items: [report, { ...report, ...invalid }] }));
    assert.ok(response.error);
    assert.equal(response.items, undefined);
  }
  const filtered = await readBatch(id, async () => ({ status: 200, items: [{ ...report, rawText: 'omitted' }] }));
  assert.deepEqual(filtered.items,[report]);
});

test('provider errors and timeout expose bounded diagnostics', async () => {
  const id = 'sample-economy-wire';
  for (const status of [401,403,429,503]) {
    const failed = await readBatch(id, async () => ({ status, items: 'private provider detail' }));
    assert.ok(failed.error);
    assert.doesNotMatch(failed.error, /private/);
  }
  const failed = await readBatch(id, async () => { throw new Error('private provider detail'); });
  assert.equal(failed.error, 'Source unavailable.');
  assert.equal((await readBatch(id, () => new Promise(() => {}), 10)).error, 'Source timed out.');
});

test('categories abstain on ties and unsupported topics while duplicate matching checks time and issuer', async () => {
  assert.deepEqual(categorize({ title: 'Oil and cement', summary: '' }), { category: 'Uncategorized', confidence: 0 });
  assert.equal(categorize({ title: 'Other', summary: '' }).category,'Uncategorized');
  assert.equal(categorize({ title: 'Deposit', summary: 'bank' }).category,'Banking');
  const a = (await readBatch('sample-market-desk')).items![0]!;
  const b = (await readBatch('sample-economy-wire')).items![0]!;
  assert.ok(nearDuplicate(a,b));
  assert.ok(!nearDuplicate(a,{ ...b, assetIds:['LUCK'] }));
  assert.ok(!nearDuplicate(a,{ ...b, discoveredAt:'2026-12-20T04:00:00Z' }));
  assert.ok(!nearDuplicate(a,{ ...b, title:'A new supply agreement' }));
});

test('Pakistan approvals preserve title, separate date semantics and reject unrelated data', async () => {
  const { projectReports } = await import('../src/news-world-bank.js');
  const now = new Date('2026-02-10T00:00:00Z');
  const item = {
    id: 'P123456', countrycode: ['PK'], project_name: 'Example project',
    boardapprovaldate: '2025-01-03T00:00:00Z',
    url: 'https://projects.worldbank.org/en/projects-operations/project-detail/P123456',
  };
  const parse = (patch: object) => projectReports({ projects: { P123456: { ...item, ...patch } } }, now);
  const article = parse({})[0]!;
  assert.equal(article.title,item.project_name);
  assert.equal(article.url,item.url);
  assert.equal(article.publishedAt,null);
  assert.equal(article.discoveredAt,now.toISOString());
  assert.match(article.summary,/^On 2025-01-03, .*IIPA summary/);
  assert.deepEqual(article.assetIds,[]);
  for (const bad of [{ countrycode: ['US'] }, { id: 'P222222' }, { boardapprovaldate: '2027-01-03T00:00:00Z' },
    { boardapprovaldate: '2025-02-30T00:00:00Z' }, { url: 'https://example.test' }]) {
    assert.throws(() => parse(bad));
  }
  assert.ok((await readBatch('sample-market-desk',async () => ({ status:200, items:[article] }))).error);
});

test('GOV.UK metadata requires Pakistani financial coverage, trusted paths and known timestamps', async () => {
  const { ukReports } = await import('../src/news-uk.js');
  const now = new Date('2026-01-01T00:00:00Z');
  const record = {
    title: 'Pakistan trade announcement', link: '/government/news/test-trade',
    public_timestamp: '2025-08-01T12:00:00+01:00', content_store_document_type: 'press_release',
  };
  const parse = (patch: object) => ukReports({ results: [{ ...record, ...patch }] }, now);
  const article = parse({})[0]!;
  assert.equal(article.publishedAt, null);
  assert.equal(article.url, 'https://www.gov.uk' + record.link);
  assert.equal(article.id, parse({ title: 'Updated Pakistan trade announcement' })[0]?.id);
  assert.match(article.summary, /Open Government Licence/);
  assert.equal(categorize({ title: article.title, summary: '' }, 'gov-uk-pk').category, 'Economy');
  assert.deepEqual(parse({ title: 'Pakistan visit' }), []);
  assert.deepEqual(parse({ title: 'Overseas investment' }), []);
  for (const patch of [{ link: '//invalid.example' }, { link: '/government/news/../test' },
    { content_store_document_type: 'speech' }, { public_timestamp: '2027-01-01T00:00:00Z' }]) {
    assert.throws(() => parse(patch));
  }
  const mixed = await readBatch('world-bank-pk', async () => ({ status: 200, items: [article] }));
  assert.ok(mixed.error);
});
