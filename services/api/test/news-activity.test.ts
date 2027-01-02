import { test } from 'node:test';
import assert from 'node:assert/strict';
import type {NewsFeed} from '@ifms/contracts';
import {verifiedPublication} from '../src/publication-times.js';
import {newsActivity,reviewedCoverage,observedActivity} from '../src/news-activity.js';

const dates=Array.from({length:15},(_,i)=>'2026-01-'+String(i+1).padStart(2,'0'));
const coverage={cutoff:'2026-01-16T05:00:00Z',completeDaysBySource:new Map([['a',new Set(dates)]])};
function feed(counts:number[]):NewsFeed {
  return {synthetic:false,sources:[{id:'a',name:'source',description:'',health:'ready'}],
    assets:[{id:'A',symbol:'A',name:'Company'}],categories:[],
    groups:counts.flatMap((count,i)=>Array.from({length:count},(_,n)=>{
      const date=dates[i]+'T01:00:00Z';
      return {canonical:{id:i+'-'+n,sourceId:'a',assetIds:['A'],title:'Test',summary:'',category:'Unknown',
        publishedAt:date,discoveredAt:date,ingestedAt:date},duplicates:[]};
    }))};
}
test('coverage cannot be inferred from poll success, dates or aliases',()=>{
  const data=feed([1,2]);
  const first=data.groups[0]!;
  const result=newsActivity({...data,groups:[...data.groups,first,
    {canonical:{...first.canonical,id:'missing',publishedAt:null},duplicates:[]}]});
  assert.equal(result?.stories,4);
  assert.equal(result?.dated,3);
  assert.equal(result?.evidence,null);
  assert.equal(newsActivity({...data,synthetic:true}),null);
  assert.equal(newsActivity(data,{...coverage,completeDaysBySource:new Map()})?.evidence,null);
});
test('only complete publication days support anomaly magnitude and weekly comparisons',()=>{
  const counts=Array(15).fill(2);
  const run=(values:number[])=>newsActivity(feed(values),coverage)?.evidence;
  assert.equal(run(counts)?.direction,'Stable');
  assert.equal(run([...counts.slice(0,8),...Array(7).fill(1)])?.direction,'Decreasing');
  const peak=run([...counts.slice(0,14),12]);
  assert.equal(peak?.direction,'Increasing');
  assert.equal(peak?.flagged,true);
  assert.equal(peak?.score,20);
  assert.deepEqual(peak?.symbols,['A']);
  assert.equal(run(Array(15).fill(0)),null);
});

test('reviewed coverage is bounded by source, timestamps and cutoff',()=>{
  const raw=JSON.stringify({cutoff:coverage.cutoff,sources:[{id:'a',days:dates}]});
  assert.equal(reviewedCoverage(raw,0),undefined);
  assert.equal(reviewedCoverage('{'),undefined);
  const reviewed=reviewedCoverage(raw,Date.parse(coverage.cutoff));
  const data=feed(Array(15).fill(1));
  assert.equal(newsActivity(data,reviewed)?.evidence?.direction,'Stable');
  data.groups[0]!.canonical.publishedAt=null;
  assert.equal(newsActivity(data,reviewed)?.evidence,null);
});

test('government metadata requires exact identity and verified first publication',()=>{
  const base_path='/government/news/example';
  const a={...feed([1]).groups[0]!.canonical,sourceId:'gov-uk-pk',publishedAt:null,url:'https://www.gov.uk'+base_path};
  const item={title:a.title,base_path,document_type:'press_release',first_published_at:'2025-12-01T02:00:00Z'};
  assert.equal(verifiedPublication(a,item),item.first_published_at);
  for(const change of [{title:'Other'},{base_path:'/other'},{first_published_at:'2028-01-01T00:00:00Z'},
    {first_published_at:undefined,public_timestamp:item.first_published_at}]) {
    assert.equal(verifiedPublication(a,{...item,...change}),null);
  }
  assert.equal(verifiedPublication({...a,url:'https://other.invalid'+base_path},item),null);
});

test('observed dates exclude gaps and duplicates and never imply complete days',()=>{
  const now=Date.parse(coverage.cutoff);
  const data=feed([1,1,0,1,1,1,1,1,4]);
  const groups=data.groups.map(({canonical:a})=>({canonical:{...a,url:'https://example.org/'+a.id,title:'Report '+a.id},duplicates:[]}));
  const result=observedActivity({...data,groups},[{...groups[0]!.canonical,publishedAt:dates[0]+'T01:00:00Z'}],now);
  for(const s of result.scopes){
    assert.deepEqual(s.days.map(d=>d.count),[1,1,1,1,1,1,1,4]);
    assert.equal(s.days.some(d=>d.date===dates[2]),false);
    assert.deepEqual(s.evidence,{median:1,mad:0,score:3,flagged:true,prior:4,recent:7,change:0.75,direction:'Increasing'});
  }
  assert.equal(newsActivity(data)?.evidence,null);
});
test('sample handles normal counts, decreasing activity, absent dates, open days and missing issuer history',()=>{
  const now=Date.parse(coverage.cutoff);
  const make=(counts:number[])=>{
    const data=feed(counts);
    return {...data,groups:data.groups.map(({canonical:a})=>({canonical:{...a,title:'Story '+a.id},duplicates:[]}))};
  };
  const get=(counts:number[])=>observedActivity(make(counts),[],now).scopes[0]!.evidence;
  assert.equal(get([1,1,1,1,1,1,1]),null);
  assert.equal(get([2,2,2,2,2,2,2,2])?.direction,'Stable');
  assert.equal(get([2,2,2,2,2,2,2,2])?.flagged,false);
  assert.equal(get([4,4,4,4,2,2,2,2])?.change,-.5);
  assert.equal(get([4,4,4,4,2,2,2,2])?.direction,'Decreasing');
  const a=make([1,1,1,1,1,1,1,1]);
  const result=observedActivity({...a,assets:[{id:'B',symbol:'B',name:'Other'}]},[],now);
  assert.equal(result.scopes[1]!.evidence,null);
  assert.equal(observedActivity(a,[],Date.parse('2026-01-09T02:00:00Z')).scopes[0]!.evidence,null);
});

test('cross-source URL replay counts once and preserves verified issuer evidence',()=>{
  const fixture=feed([1]);
  const a={...fixture.groups[0]!.canonical,url:'https://example.org/1',assetIds:[]};
  const result=observedActivity({...fixture,groups:[{canonical:a,duplicates:[]}]},[
    {title:'Alternate title',url:a.url,assetIds:['A'],publishedAt:a.publishedAt!},
  ],Date.parse(coverage.cutoff));
  assert.deepEqual(result.scopes.map(s=>s.days.map(d=>d.count)),[[1],[1]]);
});
