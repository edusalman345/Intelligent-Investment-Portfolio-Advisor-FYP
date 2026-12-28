import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import request from 'supertest';
import { loadConfig } from '../src/config.js';
import { archiveRouter, localReader } from '../src/psx-archive.js';

test('disabled archive never connects and anonymous access is denied', async () => {
  const config = loadConfig({});
  assert.equal(localReader(config, {}), undefined);
  const app = express();
  app.use(archiveRouter(undefined));
  app.use((error: {status:number}, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.sendStatus(error.status);
  });
  await request(app).get('/market/psx-history').expect(401);
});

test('archive refuses public listeners, production, invalid account and unexpected database', async () => {
  const config = loadConfig({});
  const env = { PSX_READER_DATABASE:'psx_academic', PSX_READER_PORT:'55331',
    PSX_READER_PASSWORD:'test-only', PSX_READER_ACCOUNT:'10000000-0000-4000-8000-000000000001' };
  for (const override of [{host:'0.0.0.0'}, {nodeEnv:'production'}, {trustProxyLoopback:true},
    {frontendOrigin:'https://app.example.org'}]) {
    assert.throws(() => localReader({...config,...override}, env));
  }
  assert.throws(() => localReader(config, {...env, PSX_READER_ACCOUNT:''}));
  assert.throws(() => localReader(config, {...env, PSX_READER_DATABASE:'postgres'}));
  await localReader(config, env)!.pool.end();
});
