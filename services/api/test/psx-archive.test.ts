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

test('archive date bounds are inclusive, validated and bound independently from the selected UUID',async ()=>{
  const app = express();
  const asset = '10000000-0000-4000-8000-000000000001';
  const calls:unknown[][] = [];
  const client = {
    async query(sql:string,params?:unknown[]) {
      if (params) {
        assert.match(sql,/trading_date >= \$2::date/);
        assert.match(sql,/trading_date <= \$3::date/);
        calls.push(params);
      }
      return {rows:[{instruments:[],observations:[]}]};
    },
    release() {},
  };
  app.use((req,_res,next)=>{
    req.auth = {user:{id:asset,role:'ADMIN'}} as NonNullable<typeof req.auth>;
    next();
  });
  app.use(archiveRouter({account:asset,pool:{connect:async()=>client}} as unknown as ReturnType<typeof localReader>));
  app.use((error:{status:number},_req:express.Request,res:express.Response,_next:express.NextFunction)=>res.sendStatus(error.status));
  const get = (query:string)=>request(app).get('/market/psx-history?'+query);
  for (const invalid of ['from=2024-02-30','from=0000-01-01','to=invalid','from=2025-02-03&to=2024-02-03','from=2024-02-03&from=2024-03-02']) {
    await get(invalid).expect(400);
  }
  assert.equal(calls.length,0);
  await get('asset='+asset+'&from=2024-02-29&to=2024-02-29').expect(200);
  await get('to=2024-02-29').expect(200);
  assert.deepEqual(calls,[[asset,'2024-02-29','2024-02-29'],[null,null,'2024-02-29']]);
});
