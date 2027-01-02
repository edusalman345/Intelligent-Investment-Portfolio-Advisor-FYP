import assert from 'node:assert/strict';
import {test} from 'node:test';
import {financialCategory,issuerLinks,sameStory} from '../src/news-analysis.js';
import {bisReports,referenceReports} from '../src/news-pakistan.js';
import {readBatch} from '../src/news-feed.js';

test('issuer evidence distinguishes corporate names, tickers and ordinary words',()=>{
  const codes=(title:string)=>issuerLinks(title).map(i=>i[0]);
  assert.deepEqual(codes('OGDCL and Pakistan State Oil Company Limited'),['OGDC','PSO']);
  assert.deepEqual(codes('PSX:LUCK and PSX:SYS report earnings'),['LUCK','SYS']);
  assert.deepEqual(codes('HBL quarterly results'),['HBL']);
  for(const text of ['Good LUCK for SYS users','Banking sector earnings','Habib Metropolitan Bank','PSO training course','Management Systems Limited']) {
    assert.deepEqual(codes(text),[]);
  }
  const items=referenceReports(new Date('2026-12-31T00:00:00Z'));
  assert.equal(new Set(items.map(r=>r.externalId)).size,items.length);
  assert.ok(items.every(r=>!r.publishedAt));
  assert.deepEqual([...new Set(items.flatMap(i=>codes(i.title)))].sort(),['HBL','LUCK','OGDC','PSO','SYS']);
});

test('financial rules distinguish subject from company and default to Unknown',()=>{
  const cases=[
    ['Oil company dividend','Dividends'],['Bank earnings','Earnings and financial results'],
    ['Monetary policy statement','Monetary policy'],['Merger clearance','Regulatory developments'],
    ['Commodity costs','Commodity and sector developments'],['GDP growth','Economic developments'],
    ['Board nomination','Corporate announcements'],['Community gathering','Unknown'],
  ] as const;
  for(const [title,expected] of cases) assert.equal(financialCategory(title),expected);
});

test('related wording merges only with consistent issuer, date, direction and amounts',()=>{
  const a={title:'HBL reports annual profit growth of 12%',assetIds:['HBL'],sourceDate:'2026-01-02'};
  const b={...a,title:'Annual profit growth of 12% reported by HBL',sourceDate:'2026-01-03'};
  assert.equal(sameStory(a,{...b,title:'Annual profit growth of 12% HBL reports'}),true);
  assert.equal(sameStory(a,{...b,title:a.title.replace('12','15')}),false);
  assert.equal(sameStory(a,{...a,title:a.title+' not confirmed'}),false);
  assert.equal(sameStory(a,{...a,sourceDate:'2026-02-01'}),false);
  assert.equal(sameStory(a,{...a,assetIds:['SYS']}),false);
  assert.equal(sameStory({...a,url:'https://example.test/x'},{...b,url:'https://example.test/x'}),true);
});

test('RSS metadata is scoped to SBP and rejects external entities and untrusted links',()=>{
  const url='https://www.bis.org/speeches/example';
  const xml='<rdf:RDF xmlns="rss"><item rdf:about="'+url+'"><title>Example</title><link>'+url+'</link>'+
    '<description>State Bank of Pakistan</description><dc:date>2025-01-02T00:00:00Z</dc:date></item></rdf:RDF>';
  const now=new Date('2026-01-01');
  assert.equal(bisReports(xml,now).length,1);
  assert.equal(bisReports(xml.replace('Pakistan','Example'),now).length,0);
  for (const bad of ['<!DOCTYPE x>'+xml,xml.replaceAll('www.bis.org','example.test'),xml.replace('2025','2030'),xml.slice(0,-20)]) {
    assert.throws(()=>bisReports(bad,now));
  }
});

test('government pagination stops at prior external IDs, obeys Retry-After and fails a broken page',async t=>{
  const results=[{link:'/government/news/pakistan-trade',title:'Pakistan trade',public_timestamp:'2024-01-01T00:00:00Z',content_store_document_type:'news_story'}];
  let fail=false;
  const calls=t.mock.method(globalThis,'fetch',async (url:string)=>{
    if(url.includes('start=100')) return new Response(null,{status:500});
    return fail ? new Response(null,{status:429,headers:{'Retry-After':'120'}}) : Response.json({results,total:101});
  });
  assert.ok((await readBatch('gov-uk-pk')).error);
  assert.equal(calls.mock.callCount(),2);
  const {ukReports}=await import('../src/news-uk.js');
  const id=ukReports({results},new Date())[0]!.id;
  assert.equal((await readBatch('gov-uk-pk',undefined,undefined,new Set([id]))).items?.length,1);
  fail=true;
  for(let i=0;i<2;i++) assert.match((await readBatch('gov-uk-pk')).error??'',/rate limited/);
  assert.equal(calls.mock.callCount(),4);
});

test('startup and 15 minute news schedule do not overlap and stop cleanly',async t=>{
  const {scheduleNews}=await import('../src/news-schedule.js');
  t.mock.timers.enable({apis:['setInterval']});
  let calls=0;
  const pending=Promise.withResolvers<void>();
  const task=await scheduleNews(async()=>{if (++calls===2) await pending.promise;});
  assert.equal(calls,1);
  t.mock.timers.tick(899999);
  assert.equal(calls,1);
  t.mock.timers.tick(1);
  assert.equal(calls,2);
  t.mock.timers.tick(900000);
  assert.equal(calls,2);
  pending.resolve();
  await task.stop();
  t.mock.timers.tick(900000);
  assert.equal(calls,2);
});

test('similar wording never overrides conflicting amount units or assertion status',()=>{
  const title='HBL announces annual dividend payout of PKR 10 million for shareholders';
  const item={title,assetIds:['HBL'],sourceDate:'2026-01-01'};
  for(const other of [title.replace('million','billion'),title.replace('PKR','USD'),
    title.replace('announces','cancels'),title.replace('announces','may announce'),
    title.replace('announces','proposes'),title.replace('annual','interim')]){
    assert.equal(sameStory(item,{...item,title:other}),false,other);
  }
  assert.ok(sameStory(item,{...item,title:'Annual dividend payout of PKR 10 million HBL announces for shareholders'}));
});

test('conflicting category cues use specific action before broad economic context',()=>{
  for(const [title,category] of [
    ['Oil and Gas Development Company holds community gathering','Unknown'],
    ['First aid course for software development students','Unknown'],
    ['Lucky Cement reports net loss','Earnings and financial results'],
    ['SECP enforcement over corporate earnings disclosure','Regulatory developments'],
    ['Bank declares dividend after record profits','Dividends'],
    ['Monetary policy decision after inflation report','Monetary policy'],
    ['Pakistan State Oil board of directors approves fuel supply agreement','Corporate announcements'],
    ['Crude oil prices rise','Commodity and sector developments'],
    ['Pakistan GDP growth slows','Economic developments'],
    ['Pakistani rupee strengthens against the dollar','Economic developments'],
    ['KSE-100 closes higher','Economic developments'],
  ] as const) assert.equal(financialCategory(title),category);
});

test('short exact titles deduplicate only with consistent scope and dates',()=>{
  const a={title:'PSO declares dividend',assetIds:['PSO'],sourceDate:'2026-10-01'};
  assert.ok(sameStory(a,{...a,title:'PSO   declares Dividend'}));
  assert.ok(!sameStory(a,{...a,sourceDate:'2026-12-01'}));
  assert.ok(!sameStory(a,{...a,title:'PSO cancels dividend'}));
});
