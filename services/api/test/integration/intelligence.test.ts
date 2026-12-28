import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { tokenHash } from '../../src/auth-context.js';
import { collectNews } from '../../src/news.js';
import { createTestPool, resetDatabase, testConfig } from './helpers.js';

test('M4 rejects unauthorized training, records failures, evaluates reproducibly and rolls back', async t => {
  const pool = createTestPool();
  t.after(async () => { await pool.end(); });
  await resetDatabase(pool);
  const config = testConfig();
  const app = createApp({ pool, config });
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(32).toString('base64url');
  const cookie = 'ifms_session=' + token;
  const user = await pool.query('INSERT INTO users(email) VALUES ($1) RETURNING id', [randomUUID() + '@example.test']);
  await pool.query("INSERT INTO auth_sessions(user_id,token_hash,csrf_token,expires_at) VALUES ($1,$2,$3,now()+interval '1 hour')",
    [user.rows[0].id,tokenHash(token),csrf]);
  const endpoint = '/api/v1/intelligence/';
  const get = (path: string) => request(app).get(endpoint + path).set('Cookie',cookie);
  const post = (path: string) => request(app).post(endpoint + path).set('Cookie',cookie).set('Origin',config.frontendOrigin);
  const train = () => post('train').set('X-CSRF-Token',csrf).send({});
  const activate = (runId: string) => post('activate').set('X-CSRF-Token',csrf).send({runId});

  await request(app).get(endpoint+'signals').expect(401);
  await get('models').expect(403);
  await train().expect(403);
  await activate(randomUUID()).expect(403);
  await pool.query("UPDATE users SET role='ADMIN' WHERE id=$1",[user.rows[0].id]);
  await post('train').send({}).expect(403);
  await post('activate').send({runId:randomUUID()}).expect(403);
  await post('train').set('X-CSRF-Token',csrf).send({ bars: [] }).expect(400);

  await pool.query('UPDATE news_sources SET enabled=false');
  try {
    await train().expect(503);
    const failed = await pool.query("SELECT id FROM intelligence_batches WHERE state='failed'");
    assert.equal(failed.rowCount,1);
    await activate(failed.rows[0].id).expect(409);
  } finally { await pool.query('UPDATE news_sources SET enabled=true'); }

  await collectNews(pool);
  const first = (await train().expect(201)).body.data.runId;
  const second = (await train().expect(201)).body.data.runId;
  assert.notEqual(first,second);
  const snapshots = await pool.query('SELECT result,input_snapshot FROM intelligence_batches WHERE eligible');
  assert.equal(snapshots.rowCount,2);
  assert.deepEqual(snapshots.rows[0].result,snapshots.rows[1].result);
  assert.equal(snapshots.rows[0].input_snapshot.bars.length,300);
  assert.equal(snapshots.rows[0].input_snapshot.articles.length,8);
  assert.deepEqual((await get('signals').expect(200)).body.data.signals,[]);
  for (const run of [first,second,first]) {
    await activate(run).expect(200);
    const models = (await get('models').expect(200)).body.data;
    assert.equal(models.activeId,run);
    assert.equal(models.evaluations.length,6);
  }
  await pool.query("UPDATE users SET role='INVESTOR' WHERE id=$1",[user.rows[0].id]);
  const {signals,synthetic} = (await get('signals').expect(200)).body.data;
  assert.equal(synthetic,true);
  assert.deepEqual(new Set(signals.map((s:{kind:string})=>s.kind)),new Set(['sentiment','anomaly','trend']));
  await get('models').expect(403);
});
