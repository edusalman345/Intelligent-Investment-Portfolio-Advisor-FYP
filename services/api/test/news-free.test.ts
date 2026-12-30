import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAnnouncements, readAnnouncements } from '../src/news-free.js';
import { readSbpSpeeches } from '../src/news-free-sbp.js';

const day = new Date('2026-06-15T19:10:00Z');
const item = {symbol:'HBL', title:'Test only', published_at:'2026-06-16', date:'2026-06-16',
  source_name:'psx', document_url:'https://dps.psx.com.pk/download/document/123.pdf'};

test('announcement identity, date in Karachi and safe document links', () => {
  const parse = (extra:Record<string,unknown>) => parseAnnouncements('HBL',{data:[{...item,...extra}]},day);
  assert.deepEqual(parse({})[0],{symbol:'HBL',title:item.title,date:item.date,url:item.document_url});
  assert.equal(parse({document_url:'https://example.test/fake.pdf'})[0]?.url,null);
  for (const extra of [{symbol:'SYS'},{published_at:'2026-06-15'}, {date:'2026-06-17',published_at:'2026-06-17'},
    {date:'2026-02-30',published_at:'2026-02-30'},{source_name:'unknown'}, {title:' '}]) {
    assert.throws(()=>parse(extra));
  }
});

test('announcement adapter rejects throttling, invalid issuer and oversized payloads', async t => {
  const mock = t.mock.method(globalThis,'fetch',async () => new Response('',{status:429}));
  await assert.rejects(readAnnouncements(),/unavailable/);
  mock.mock.mockImplementation(async () => Response.json({data:[item]}));
  await assert.rejects(readAnnouncements());
  mock.mock.mockImplementation(async () => new Response('x'.repeat(65537)));
  await assert.rejects(readAnnouncements(),/too large/);
});

test('reviewed BIS speech links use the speech date and carry no equity association',async () => {
  const items = await readSbpSpeeches();
  assert.deepEqual(items.map(item => item.date),['2025-12-03','2025-12-02']);
  assert.ok(items.every(item=>item.symbol==='SBP' && item.url?.startsWith('https://www.bis.org/review/')));
});
