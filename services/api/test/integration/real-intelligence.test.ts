import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import type {Pool} from 'pg';
import request from 'supertest';
import {createApp} from '../../src/app.js';
import {tokenHash} from '../../src/auth-context.js';
import {collectNews,readNewsFeed} from '../../src/news.js';
import {refreshEvents} from '../../src/events.js';
import {scoreHeadlines} from '../../src/sentiment.js';
import {createTestPool,resetDatabase,testConfig} from './helpers.js';

test('local model review requires the authorized account, CSRF, unchanged coverage and an intact artifact',async t=>{
  const pool=createTestPool();
  const env=process.env;
  const dir=await mkdtemp(join(tmpdir(),'iipa-test-'));
  process.env={...env,IIPA_NEWS_MODE:'pakistan-public',IIPA_VOLUME_MODELS:dir,NODE_ENV:'test',
    IIPA_SENTIMENT_MODEL:join(dir,'test.json')};
  t.after(async()=>{process.env=env;await pool.end();});
  await resetDatabase(pool);
  const config={...testConfig(),nodeEnv:'development'};
  const token=randomBytes(32).toString('base64url');
  const csrf=randomUUID();
  const cookie='ifms_session='+token;
  const id=randomUUID();
  await pool.query('INSERT INTO users(id,email) VALUES ($1,$2)',[id,id+'@example.test']);
  await pool.query("INSERT INTO auth_sessions(user_id,token_hash,csrf_token,expires_at) VALUES ($1,$2,$3,now()+interval '1 hour')",[id,tokenHash(token),csrf]);
  const rows=Array.from({length:120},(_,i)=>['OGDC','HBL','SYS','PSO','LUCK','KSE100'].map(symbol=>({
    symbol,asset:symbol,day:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),volume:String(20+i%7),
  }))).flat();
  const db={connect:async()=>({query:async()=>({rows}),release(){}})} as unknown as Pool;
  const bind=(account:string)=>createApp({pool,config,reader:{account,pool:db}});
  let app=bind(id);
  const root='/api/v1/intelligence/volume-models';
  const get=()=>request(app).get(root).set('Cookie',cookie);
  const post=(path='')=>request(app).post(root+path).set('Origin',config.frontendOrigin).set('Cookie',cookie).set('X-CSRF-Token',csrf);
  await request(app).get(root).expect(401);
  await post().send({}).expect(403);
  await pool.query("UPDATE users SET role='ADMIN' WHERE id=$1",[id]);
  await post().unset('X-CSRF-Token').send({}).expect(403);
  await post().send({volume:10}).expect(400);
  app=bind(randomUUID());
  await post().send({}).expect(403);
  app=bind(id);
  const run=(await post().send({}).expect(201)).body.data.id;
  await post('/activate').send({id:randomUUID()}).expect(409);
  await post('/activate').send({id:run}).expect(200);
  app=bind(id);
  assert.equal((await get()).body.data.activeId,run);
  await post('/activate').send({id:null}).expect(200);
  assert.equal((await get()).body.data.activeId,null);
  rows[0]!.volume='22';
  assert.deepEqual((await get()).body.data.runs,[]);
  rows[0]!.volume='20';
  await writeFile(join(dir,run+'.json'),'{}');
  await get().expect(503);
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:502}));
  const previous=(await readNewsFeed(pool,true)).groups.map(g=>g.canonical);
  await collectNews(pool);
  const snapshot=await readNewsFeed(pool,true);
  const expected=snapshot.groups.length;
  const categories=snapshot.groups.map(g=>[g.canonical.id,g.canonical.category,g.canonical.categoryMethod]);
  const dividends=snapshot.groups.map(g=>g.canonical).filter(a=>a.category==='Dividends'&&a.sourceId==='pk-references');
  assert.ok(dividends.length>=2);
  for(const a of dividends){
    const saved=previous.find(row=>row.id===a.id);
    assert.equal(a.categoryMethod,saved?.categoryMethod??'Financial title rules v2');
  }
  await collectNews(pool);
  const replay=await readNewsFeed(pool,true);
  assert.deepEqual(replay.groups.map(g=>[g.canonical.id,g.canonical.category,g.canonical.categoryMethod]),categories);
  assert.ok(expected>=10);
  const before=await request(app).get('/api/v1/intelligence/sentiment').set('Cookie',cookie).expect(200);
  let count=0;
  const classify=async(titles:string[])=>{count+=titles.length;return titles.map(()=>({label:'positive' as const,score:.8}));};
  await scoreHeadlines(pool,classify);
  await scoreHeadlines(pool,classify);
  assert.equal(count,before.body.data.pending);
  const response=await request(app).get('/api/v1/intelligence/sentiment').set('Cookie',cookie).expect(200);
  assert.equal(response.body.data.predictions.length,expected);
  assert.equal(response.body.data.pending,0);
  assert.equal(response.body.data.predictions.filter((r:{symbols:string[]})=>r.symbols.length).length,8);
  await request(app).get('/api/v1/intelligence/news-activity').expect(401);
  const activity=await request(app).get('/api/v1/intelligence/news-activity').set('Cookie',cookie).expect(200);
  assert.equal(activity.body.data.evidence,null);
  assert.equal(activity.body.data.sample.scopes.length,6);
  assert.equal(activity.body.data.sample.scopes[0].evidence,null);
  await refreshEvents(pool);
  await refreshEvents(pool);
  const graph=(await request(app).get('/api/v1/events').set('Cookie',cookie).expect(200)).body.data;
  const issuerEvents=graph.events.filter((event:{assetIds:string[]})=>event.assetIds.length);
  assert.equal(issuerEvents.length,8);
  assert.equal(new Set(issuerEvents.flatMap((e:{assetIds:string[]})=>e.assetIds)).size,5);
  // A replay may encounter previously saved abstentions. Never assign a sentiment bonus to those.
  const scored=new Set(response.body.data.predictions.filter((p:{label:string|null})=>p.label!==null)
    .map((p:{id:string})=>p.id));
  for(const item of issuerEvents){
    assert.equal(item.significance.factors.some((f:{name:string})=>f.name==='Sentiment'),
      scored.has(item.evidence[0].id));
  }
  assert.ok(graph.relations.some((r:{type:string;note:string})=>r.type==='Temporal development' && r.note.includes('SBP')));
});
