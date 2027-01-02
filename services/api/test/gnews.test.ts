import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Budget,GNews,limits,normalize } from '../src/gnews.js';
import { analyze } from '../src/gnews-local.js';

const now=Date.UTC(2026,10,20);
const titles=['OGDCL reports profit','Pakistan State Oil declares dividend','Lucky Cement reports earnings',
  'Habib Bank Limited reports revenue','Systems Limited declares dividend','Pakistan economy'];
const article=(id:number)=>({title:titles[id%6],publishedAt:new Date(now-86400000).toISOString(),
  url:'https://example.org/story/'+id,source:{name:'Fixture'}});
const response=(rows:unknown[],total=rows.length)=>({totalArticles:total,articles:rows});

test('shared quotas survive reopen, enforce each cap, and reset by UTC date',()=>{
  const dir=mkdtempSync(join(tmpdir(),'gnews-'));
  const file=join(dir,'budget.sqlite');
  const a=new Budget(file);
  const b=new Budget(file);
  let time=now;
  try{
    for(const key of Object.keys(limits) as (keyof typeof limits)[]){
      for(let i=0;i<limits[key];i++)assert.equal((i%2?a:b).take(key,time+=1200),'ok');
      assert.equal(b.take(key,time+=1200),'budget');
    }
    assert.deepEqual(a.usage(time),limits);
  }finally{a.close();b.close();}
  const c=new Budget(file);
  try{
    assert.equal(c.take('manual',time+2000),'budget');
    assert.equal(c.take('manual',now+86400000),'ok');
  }finally{c.close();rmSync(dir,{recursive:true});}
});

test('reject unzoned, invalid, out-of-window and unsafe publisher metadata',()=>{
  for(const override of [{publishedAt:'2026-11-19'},{publishedAt:'2026-11-31T00:00:00Z'},
    {publishedAt:new Date(now+1).toISOString()},{url:'javascript:void(0)'},{url:'https://user@example.com/'}])
    assert.throws(()=>normalize(response([{...article(0),...override}]),now-86400000,now,now));
  for(const title of ['Good LUCK','SYS upgrade','HBL PSL results','PSO volunteers'])
    assert.deepEqual(normalize(response([{...article(0),title}]),0,now,now).rows[0]?.assetIds,[]);
});

test('single flight, all issuers, pagination, incremental replay, transient intelligence and throttling',async()=>{
  const db=new Budget(':memory:');
  let t=now,rate=false;
  const urls:URL[]=[];
  const client=new GNews(db,'fixture',async(input,init)=>{
    const u=new URL(String(input));urls.push(u);
    assert.ok(!u.href.includes('fixture'));
    assert.equal(new Headers(init?.headers).get('X-Api-Key'),'fixture');
    assert.equal(init?.redirect,'error');
    if(rate)return new Response(null,{status:429,headers:{'Retry-After':'500'}});
    if(urls.length===1)return Response.json(response(Array.from({length:10},(_,i)=>article(i)),11));
    if(urls.length===7)return Response.json(response([article(10)],11));
    return Response.json(response(urls.length<=6?[article(urls.length-1)]:[]));
  },()=>t,async()=>{t+=1200;});
  try{
    await Promise.all([client.collect(),client.collect(true)]);
    const snap=client.snapshot();
    assert.deepEqual(snap.usage,{company:5,general:1,manual:0,history:1});
    assert.equal(urls[6]?.searchParams.get('page'),'2');
    assert.deepEqual([...new Set(snap.rows.flatMap(r=>r.assetIds))].sort(),['HBL','LUCK','OGDC','PSO','SYS']);
    const analysis=await analyze(snap,async()=>new Map());
    assert.equal(analysis.observedDays,1);
    assert.ok(analysis.rows.some(r=>r.events.some(e=>e.significance!==null)));
    t+=14400000;
    await client.collect(true);
    assert.equal(client.snapshot().rows.length,snap.rows.length);
    assert.ok(urls[7]!.searchParams.get('from')!>urls[0]!.searchParams.get('from')!);
    rate=true;
    await client.collect();
    assert.match(client.status,/429/);
    await client.collect(true);
    assert.equal(urls.length,14);
    assert.equal(client.snapshot().rows.length,snap.rows.length);
    t+=501000;rate=false;
    await client.collect();
    assert.match(client.status,/finished/);
  }finally{db.close();}
});

test('failed transport and malformed or repeated pages cannot certify coverage',async()=>{
  const db=new Budget(':memory:');
  let time=now;
  const client=new GNews(db,'fixture',async()=>Response.json(response(Array(10).fill(article(1)),12)),
    ()=>time,async()=>{time+=1200;});
  await client.collect();
  assert.match(client.status,/Partial/);
  assert.equal(client.snapshot().rows.length,1);
  const broken=new GNews(db,'fixture',async()=>{throw Error('sensitive provider detail');},()=>time,async()=>{time+=1200;});
  await broken.collect();
  assert.match(broken.status,/unavailable/);
  assert.equal(broken.snapshot().usage.company,6);
  db.close();
});
