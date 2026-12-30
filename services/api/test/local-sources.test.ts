import assert from 'node:assert/strict';
import { test } from 'node:test';
import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import type { AppConfig } from '../src/config.js';
import type { localReader } from '../src/psx-archive.js';
import { localSources } from '../src/local-sources.js';

test('source grants are separate, admin-bound, time-limited and checked again before serving', async () => {
  const app = express();
  const config = {nodeEnv:'development',host:'127.0.0.1',trustProxyLoopback:false} as AppConfig;
  const env: NodeJS.ProcessEnv = {};
  const user = {id:'owner',role:'ADMIN'};
  let signedIn = false;
  let calls = 0;
  app.use((req,_res,next)=>{
    if (signedIn) req.auth = {user} as NonNullable<typeof req.auth>;
    next();
  });
  app.use(localSources(config,{account:'owner'} as ReturnType<typeof localReader>,{
    market:async ()=>{ calls++; throw new Error('private upstream detail'); },
    announcements:async ()=>{ calls++; delete env.IIPA_ANNOUNCEMENTS_UNTIL; return []; },
  },env));
  const errors: ErrorRequestHandler = (error,_req,res,_next)=>{ res.status(error.status).json({code:error.code}); };
  app.use(errors);
  const get = (path='')=>request(app).get('/market/pakistan'+path);
  await get().expect(401);
  signedIn=true;
  user.role='INVESTOR';
  await get().expect(403);
  user.role='ADMIN';
  user.id='other';
  await get().expect(200,{data:null});
  user.id='owner';
  await get().expect('Cache-Control','private, no-store').expect(200,{data:{market:false,announcements:false}});
  env.IIPA_DELAYED_UNTIL='2000-01-01T00:00:00Z';
  await get('/market').expect(403);
  env.IIPA_DELAYED_UNTIL=new Date(Date.now()+60000).toISOString();
  await get('/announcements').expect(403);
  await get('/market?since=2000-01-01').expect(400);
  await get('/market?url=unsupported').expect(400);
  assert.equal(calls,0);
  await get('/market').expect(503,{code:'SOURCE_UNAVAILABLE'});
  env.IIPA_ANNOUNCEMENTS_UNTIL=env.IIPA_DELAYED_UNTIL;
  await get('/announcements').expect(403);
  assert.equal(calls,2);
  config.nodeEnv='production';
  await get('/market').expect(200,{data:null});
  assert.equal(calls,2);
});
