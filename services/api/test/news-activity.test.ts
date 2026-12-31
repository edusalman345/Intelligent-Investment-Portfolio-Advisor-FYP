import { test } from 'node:test';
import assert from 'node:assert/strict';
import type {NewsFeed} from '@ifms/contracts';
import {verifiedPublication} from '../src/publication-times.js';
import {newsActivity,reviewedCoverage} from '../src/news-activity.js';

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
