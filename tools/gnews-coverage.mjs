/* global fetch, AbortSignal, console */
import process from 'node:process';
import {URL, URLSearchParams} from 'node:url';
// On-demand academic availability probe. No persistence or coverage attestation.
import {setTimeout as pause} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
const {values}=parseArgs({options:{live:{type:'boolean'},end:{type:'string'}}});
const names=['Oil and Gas Development Company','OGDCL','OGDC','Pakistan State Oil',
  'Lucky Cement','Habib Bank Limited','HBL','Systems Limited'];
const q=names.map(s=>'"'+s+'"').join(' OR ');
const day=86400000;
const pkt=5*3600000;
const latest=Math.floor((Date.now()+pkt-day)/day)*day-pkt;
const end=values.end ? Date.parse(values.end+'T00:00:00+05:00') : latest;
const iso=t=>new Date(t).toISOString();
if(!Number.isFinite(end)||end>latest||q.length>200||
  (values.end && iso(end+pkt).slice(0,10)!==values.end)) throw Error('Invalid exclusive end date');
const urls=Array.from({length:15},(_,i)=>{
  const start=end-(15-i)*day;
  const query=new URLSearchParams({q,lang:'en',country:'pk',in:'title',max:'10',sortby:'publishedAt',
    from:iso(start),to:iso(start+day-1)});
  return new URL('https://gnews.io/api/v4/search?'+query);
});
const digest=s=>createHash('sha256').update(s).digest('hex');
const key=process.env.GNEWS_API_KEY;
let requests=0;
async function inspect(url){
  const seen=new Set();
  let total;
  for(let p=1;p<=6;p++){
    if(requests++) await pause(1200);
    url.searchParams.set('page',String(p));
    const r=await fetch(url,{headers:{'X-Api-Key':key},redirect:'error',credentials:'omit',
      signal:AbortSignal.timeout(15000)});
    if(r.status!==200){await r.body?.cancel();throw Error('HTTP '+r.status);}
    const input=await r.json();
    const {articles,totalArticles}=input;
    total??=totalArticles;
    if(!Number.isSafeInteger(total)||total<0||total!==totalArticles||
       !Array.isArray(articles)||articles.length!==Math.min(10,total-10*(p-1)))return 'inconsistent';
    for(const item of articles){
      const time=Date.parse(item.publishedAt);
      if(!/(?:Z|[+-]\d\d:\d\d)$/.test(item.publishedAt)||!Number.isFinite(time)||
          time<Date.parse(url.searchParams.get('from'))||time>Date.parse(url.searchParams.get('to'))||
          !item.source?.name||!item.source.url||!item.url?.startsWith('https://'))return 'unverified metadata';
      const canonical=new URL(item.url);
      canonical.hash='';
      seen.add(digest(canonical.href));
    }
    if(10*p>=total)return seen.size===total ? {distinctLinks:seen.size} : 'duplicate or unstable page';
  }
  return 'truncated';
}
if(!values.live){
  console.log('Offline only. 15 closed Pakistan days, up to 90 requests. Exclusive end',iso(end+pkt).slice(0,10));
}else if(!key || process.env.CI || process.env.NODE_ENV==='production'){
  console.error('Local academic key required.');process.exitCode=1;
}else{
  try{
    for(const u of urls)console.log(u.searchParams.get('from'),await inspect(u));
    console.log('Search results only. No verified complete days or confirmed issuer identities inferred.');
  }catch(e){
    console.error(/^HTTP \d{3}$/.test(e.message)?e.message:'Request or metadata unavailable', 'Stopped. Coverage unknown.');
    process.exitCode=1;
  }
}
