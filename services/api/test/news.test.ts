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
