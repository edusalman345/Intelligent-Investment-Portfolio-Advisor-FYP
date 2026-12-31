import assert from 'node:assert/strict';
import test from 'node:test';
import type {NewsArticle,NewsFeed} from '@ifms/contracts';
import {detectEvents,relateEvents} from '../src/events-detect.js';
import {assets} from '../src/news-feed.js';
import {issuerLinks} from '../src/news-analysis.js';
import {referenceReports} from '../src/news-pakistan.js';

const cutoff='2026-12-31T01:00:00Z';
const articles:NewsArticle[]=referenceReports(new Date(cutoff)).map(r=>({
  ...r,assetIds:issuerLinks(r.title).map(row=>row[0]),ingestedAt:cutoff,sourceId:'pk-references',category:'Unknown',
}));
const feed=(items=articles):NewsFeed=>({synthetic:false,assets,categories:[],sources:[],
  groups:items.map(canonical=>({canonical,duplicates:[]}))});

test('official references separate statements and approvals from execution, with five issuers and sectors',()=>{
  const records=detectEvents(feed(),cutoff);
  assert.equal(records.length,10);
  const events=records.map(row=>row.event);
  assert.deepEqual(new Set(events.flatMap(e=>e.assetIds)),new Set(['PSO','OGDC','LUCK','SYS','HBL']));
  assert.equal(events.filter(e=>e.assetIds.length).length,8);
  assert.equal(records.filter(r=>r.entities.some(e=>e.kind==='Sector')).length,8);
  for (const event of events) {
    assert.equal(event.occurredAt,null);
    assert.ok(event.referenceDate);
    assert.equal(event.status,'identified');
    if (event.title.includes('proposal')) assert.match(event.statusNote!,/unverified/);
  }
  const links=relateEvents(events,articles);
  assert.equal(links.length,1);
  assert.match(links[0]!.note,/SBP.*49 days/);
  assert.equal(links[0]!.evidence.length,2);
});

test('opinion, missing catalog identity, future and altered reference evidence fail closed',()=>{
  const article=articles[0]!;
  for (const item of [{...article,title:article.title+' might occur'},{...article,url:'https://example.invalid'},
    {...article,sourceDate:'2027-01-01'},{...article,ingestedAt:'2027-01-01T00:00:00Z'}]) {
    assert.deepEqual(detectEvents(feed([item]),cutoff),[]);
  }
  const unresolved=detectEvents({...feed([article]),assets:[]},cutoff)[0]!;
  assert.equal(unresolved.event.status,'insufficient');
  assert.equal(unresolved.entities[0]!.status,'unresolved');
  assert.equal(unresolved.event.significance.score,null);
  const ambiguous=detectEvents({...feed([article]),assets:[...assets,...assets]},cutoff)[0]!;
  assert.equal(ambiguous.entities[0]!.status,'ambiguous');
  assert.deepEqual(ambiguous.event.assetIds,[]);
});

test('priority cites only applicable model and article evidence available by the assessment cutoff',()=>{
  const article=articles[0]!;
  const score={model:'fpb-v1',classifiedAt:cutoff,label:'positive',score:.9};
  const assess=(value:typeof score)=>detectEvents(feed([article]),cutoff,new Map([[article.id,value]]))[0]!.event.significance;
  assert.equal(assess(score).score,.7);
  assert.equal(assess({...score,label:'neutral'}).score,.65);
  assert.equal(assess({...score,model:'preview'}).score,.65);
  assert.equal(assess({...score,classifiedAt:'2027-01-01T00:00:00Z'}).score,.65);
  assert.equal(assess(score).factors.find(f=>f.name==='Sentiment')!.evidence[0]!.id,article.id);
});

test('coincident World Bank approvals need shared subject evidence',()=>{
  const projects=['Flood recovery','Solar energy','Flood rehabilitation'].map((title,i)=>({
    ...articles[0]!,id:'wb-'+i,title,sourceId:'world-bank-pk',assetIds:[],
    summary:'On 2026-01-01, the World Bank approved project financing in Pakistan.',
  }));
  const events=detectEvents(feed(projects),cutoff).map(row=>row.event);
  const links=relateEvents(events,projects);
  assert.equal(links.length,1);
  assert.match(links[0]!.note,/flood/);
});

test('GOV.UK speculation establishes only that a government update exists',()=>{
  const source={...articles[0]!,sourceId:'gov-uk-pk',title:'PSO may announce a dividend',
    summary:'The UK government issued a financial news update about Pakistan.'};
  const events=detectEvents(feed([source]),cutoff).map(row=>row.event);
  assert.equal(events.length,1);
  assert.deepEqual(events[0]!.classifications.map(c=>c.label),['Public announcement']);
  assert.deepEqual(events[0]!.assetIds,[]);
  assert.match(events[0]!.statusNote!,/reporting only/);
});
