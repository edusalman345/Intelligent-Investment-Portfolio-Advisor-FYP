import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import request from 'supertest';
import express from 'express';
import { loadAuth } from '../../src/auth-context.js';
import { refreshEvents } from '../../src/events.js';
import { createNewsRouter } from '../../src/news.js';
import { createApp } from '../../src/app.js';
import { tokenHash } from '../../src/auth-context.js';
import { collectNews, readNewsFeed } from '../../src/news.js';
import { createTestPool, resetDatabase, testConfig } from './helpers.js';

test('M5 collection is admin-only, source constrained and safe to replay concurrently', async t => {
  const pool = createTestPool();
  t.after(async () => { await pool.end(); });
  await resetDatabase(pool);
  const config = testConfig();
  const app = createApp({ pool, config });
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(32).toString('base64url');
  const cookie = 'ifms_session=' + token;
  const user = (await pool.query('INSERT INTO users(email) VALUES ($1) RETURNING id', [randomUUID() + '@example.test'])).rows[0];
  await pool.query("INSERT INTO auth_sessions(user_id,token_hash,csrf_token,expires_at) VALUES ($1,$2,$3,now()+interval '1 hour')",
    [user.id,tokenHash(token),csrf]);
  const collect = () => request(app).post('/api/v1/news/collections').set('Origin',config.frontendOrigin).set('Cookie',cookie);
  const desk = { sourceId:'sample-market-desk' };
  await request(app).get('/api/v1/news').expect(401);
  await request(app).get('/api/v1/news/operations').set('Cookie',cookie).expect(403);
  await collect().set('X-CSRF-Token',csrf).send(desk).expect(403);
  await pool.query("UPDATE users SET role='ADMIN' WHERE id=$1",[user.id]);
  await collect().send(desk).expect(403);
  await collect().set('X-CSRF-Token',csrf).send({ sourceId:'https://example.test' }).expect(400);
  await collect().set('X-CSRF-Token',csrf).send({ ...desk, url:'https://example.test' }).expect(400);
  await collectNews(pool);
  const initial = await readNewsFeed(pool);
  assert.equal(initial.synthetic,true);
  assert.equal(initial.groups.length,8);
  assert.equal(initial.groups.find(g => g.canonical.id === 'technology-metadata-example')?.canonical.publishedAt,null);
  await Promise.all([collectNews(pool),collectNews(pool)]);
  assert.deepEqual((await readNewsFeed(pool)).groups,initial.groups);
  const alias = await request(app).get('/api/v1/news/energy-import-cost-scenarios-wire').set('Cookie',cookie).expect(200);
  assert.equal(alias.body.data.canonical.id,'energy-import-cost-scenarios');
  assert.equal(alias.body.data.canonical.category,'Energy');
  assert.equal(alias.body.data.duplicates.length,1);
  const run = await collect().set('X-CSRF-Token',csrf).send(desk).expect(200);
  assert.equal(run.body.data.accepted,0);
  assert.equal(run.body.data.duplicates,5);
  const delayed = express();
  delayed.use(express.json(),loadAuth(pool),createNewsRouter(pool, async () => { throw new Error('private diagnostic'); }));
  const replay = await request(delayed).post('/news/collections').set('Cookie',cookie)
    .set('X-CSRF-Token',csrf).send(desk).expect(200);
  assert.equal(replay.body.data.status,'completed');
  assert.match(replay.body.data.message,/processing is pending/);
  assert.doesNotMatch(replay.body.data.message,/private diagnostic/);
  const persisted = await pool.query('SELECT message FROM news_collection_runs WHERE id=$1',[replay.body.data.id]);
  assert.equal(persisted.rows[0].message,replay.body.data.message);
  const unavailable = await collect().set('X-CSRF-Token',csrf).send({ sourceId:'sample-company-bulletin' }).expect(200);
  assert.equal(unavailable.body.data.status,'failed');
  const ops = await request(app).get('/api/v1/news/operations').set('Cookie',cookie).expect(200);
  assert.ok(ops.body.data.runs.some((row:{id:string}) => row.id === unavailable.body.data.id));
});

test('real and fixture news are isolated across source switches and retries', async t => {
  const pool = createTestPool();
  const prior = process.env.IIPA_NEWS_MODE;
  t.after(async () => {
    if (prior === undefined) delete process.env.IIPA_NEWS_MODE;
    else process.env.IIPA_NEWS_MODE = prior;
    await pool.end();
  });
  await resetDatabase(pool);
  process.env.IIPA_NEWS_MODE = 'synthetic';
  await collectNews(pool);
  const stub = t.mock.method(globalThis, 'fetch', async (url: string) => url.startsWith('https://www.gov.uk/')
    ? Response.json({ results: [{
      title: 'Pakistan trade test', content_store_document_type: 'press_release',
      link: '/government/news/pakistan-trade-test', public_timestamp: '2023-01-01T01:30:00Z',
    }] }) : Response.json({ projects: {
    P123456: {
      id: 'P123456', project_name: 'Test project', countrycode: ['PK'],
      boardapprovaldate: '2022-03-04T00:00:00Z',
      url: 'https://projects.worldbank.org/en/projects-operations/project-detail/P123456',
    },
  } }));
  process.env.IIPA_NEWS_MODE = 'world-bank-pk';
  await collectNews(pool);
  await collectNews(pool);
  await refreshEvents(pool);
  await refreshEvents(pool);
  const events = await pool.query("SELECT record FROM detected_events WHERE article_id='wb-p123456'");
  assert.equal(events.rowCount, 1);
  assert.equal(events.rows[0].record.occurredAt, '2022-03-04');
  assert.equal(stub.mock.callCount(),2);
  const feed = await readNewsFeed(pool);
  assert.equal(feed.synthetic,false);
  assert.deepEqual(feed.sources.map(source => source.id),['world-bank-pk']);
  assert.deepEqual(feed.groups.map(group => group.canonical.id),['wb-p123456']);
  assert.deepEqual(feed.assets,[]);
  assert.equal(feed.groups[0]?.canonical.category, 'Uncategorized');
  process.env.IIPA_NEWS_MODE = 'pakistan-public';
  await collectNews(pool);
  await collectNews(pool);
  await refreshEvents(pool);
  const combined = await readNewsFeed(pool);
  assert.equal(combined.synthetic, false);
  assert.deepEqual(combined.groups.map(group => group.canonical.sourceId).sort(), ['gov-uk-pk','world-bank-pk']);
  const enriched = await readNewsFeed(pool,true);
  assert.equal(enriched.groups.filter(g=>g.canonical.sourceId==='pk-references').length,10);
  assert.equal(enriched.groups.flatMap(g=>g.canonical.assetIds).length,8);
  const stock=enriched.groups.find(g=>g.canonical.assetIds.includes('HBL'))!.canonical;
  assert.equal(stock.category,'Earnings and financial results');
  assert.deepEqual(stock.sectors,['Banking']);
  assert.ok(stock.processedAt);
  assert.equal(stock.processingStatus,'Processed');
  assert.equal(stock.publishedAt,null);
  assert.equal(enriched.sources.find(s=>s.id==='bis-sbp')?.health,'unavailable');
  assert.equal(enriched.groups.find(g=>g.canonical.sourceId==='gov-uk-pk')?.canonical.sourceDate,'2023-01-01');
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM news_articles WHERE source_id='pk-references'")).rows[0].count,10);
  const announcements = await pool.query("SELECT record FROM detected_events WHERE article_id LIKE 'uk-%'");
  assert.equal(announcements.rowCount, 1);
  assert.equal(announcements.rows[0].record.occurredAt, null);
  assert.equal(announcements.rows[0].record.classifications[0].label, 'Public announcement');
  process.env.IIPA_NEWS_MODE = 'world-bank-pk';
  assert.equal((await readNewsFeed(pool)).groups.length, 1);
  process.env.IIPA_NEWS_MODE = 'synthetic';
  assert.equal((await readNewsFeed(pool)).groups.length,8);
  process.env.IIPA_NEWS_MODE = 'bad-mode';
  await assert.rejects(collectNews(pool));
});
