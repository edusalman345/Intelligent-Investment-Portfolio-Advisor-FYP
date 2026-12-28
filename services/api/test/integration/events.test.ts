import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { tokenHash } from '../../src/auth-context.js';
import { refreshEvents } from '../../src/events.js';
import { collectNews } from '../../src/news.js';
import { createTestPool, resetDatabase, testConfig } from './helpers.js';

test('M6 persists an idempotent graph from canonical news and protects events and evidence', async () => {
  const pool = createTestPool();
  try {
    await resetDatabase(pool);
    const app = createApp({ pool, config: testConfig() });
    await request(app).get('/api/v1/events').expect(401);
    await request(app).get('/api/v1/events/pso-supply-supply').expect(401);
    const token = randomBytes(32).toString('base64url');
    const cookie = 'ifms_session=' + token;
    await pool.query(
      'WITH actor AS (INSERT INTO users(email) VALUES($1) RETURNING id) ' +
      'INSERT INTO auth_sessions(user_id,token_hash,csrf_token,expires_at) ' +
      "SELECT id,$2,$3,NOW()+INTERVAL '15 minutes' FROM actor",
      [randomUUID() + '@example.test', tokenHash(token), randomBytes(32).toString('base64url')],
    );
    await collectNews(pool);
    await refreshEvents(pool);
    const read = () => request(app).get('/api/v1/events').set('Cookie', cookie).expect(200);
    const first = (await read()).body.data;
    assert.equal(first.synthetic, true);
    assert.equal(first.events.length, 5);
    assert.equal(first.relations.length, 3);
    await refreshEvents(pool);
    assert.deepEqual((await read()).body.data, first);
    const detail = await request(app).get('/api/v1/events/pso-supply-supply').set('Cookie', cookie).expect(200);
    assert.equal(detail.body.data.event.classifications.length, 2);
    assert.equal(detail.body.data.articles[0].id, 'pso-supply');
    assert.equal(detail.body.data.entities[0].assetId, 'PSO');
    assert.equal(detail.body.data.relations.length, 2);
    await request(app).get('/api/v1/events/unknown').set('Cookie', cookie).expect(404);
    await request(app).get('/api/v1/events/%20').set('Cookie', cookie).expect(400);
    const { fromEventId, toEventId } = first.relations[0];
    await assert.rejects(pool.query(
      'INSERT INTO event_relations(first_id,second_id,relation) VALUES($1,$2,$3)',
      [toEventId, fromEventId, { fromEventId: toEventId, toEventId: fromEventId, confidence: .5 }],
    ), { code: '23514' });
  } finally { await pool.end(); }
});
