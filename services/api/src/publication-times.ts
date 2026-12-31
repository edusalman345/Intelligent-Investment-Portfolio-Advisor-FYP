import { z } from 'zod';
import type { NewsArticle, NewsFeed } from '@ifms/contracts';

const content = z.object({
  base_path:z.string(), title:z.string(), first_published_at:z.iso.datetime({offset:true}),
  document_type:z.enum(['news_story','world_news_story','press_release']),
});
const eligible=(a:NewsArticle)=>a.sourceId==='gov-uk-pk' && !a.publishedAt && a.url &&
  /^https:\/\/www[.]gov[.]uk\/government\/news\/[a-z0-9-]{1,240}$/.test(a.url);

export function verifiedPublication(a:NewsArticle,body:unknown) {
  const parsed=content.safeParse(body);
  if (!eligible(a) || !parsed.success) return null;
  const item=parsed.data;
  if (item.title!==a.title || 'https://www.gov.uk'+item.base_path!==a.url ||
      !(Date.parse(item.first_published_at)<=Date.parse(a.discoveredAt))) return null;
  return item.first_published_at;
}

// Process-local metadata only. No document body or publisher text retained.
const cache=new Map<string,{title:string;date:string}>();
let resume=0;
export async function collectTimes(feed:NewsFeed) {
  if (feed.synthetic!==false || Date.now()<resume) return;
  const candidates=feed.groups.map(g=>g.canonical).filter(a=>eligible(a) &&
    cache.get(a.url!)?.title!==a.title).slice(0,25);
  for (const a of candidates) {
    try {
      const url=a.url!;
      const response=await fetch('https://www.gov.uk/api/content'+new URL(url).pathname,
        {redirect:'error',credentials:'omit',signal:AbortSignal.timeout(7000)});
      if(!response.ok || !response.body) {
        await response.body?.cancel();
        if(response.status===429 || response.status===503) {
          const retry=response.headers.get('retry-after')??'';
          const until=/^\d+$/.test(retry)?Date.now()+Number(retry)*1000:Date.parse(retry);
          resume=Math.max(Date.now()+900000,Number.isFinite(until)?until:0);
          break;
        }
        continue;
      }
      const stream=response.body.getReader();
      let length=0;
      const chunks:Uint8Array[]=[];
      while(true){
        const {done,value}=await stream.read();
        if(done) break;
        length+=value.length;
        if(length>512000){await stream.cancel();throw Error('Oversize');}
        chunks.push(value);
      }
      const date=verifiedPublication(a,JSON.parse(Buffer.concat(chunks).toString('utf8')));
      if(date) cache.set(url,{title:a.title,date});
    } catch { break; }
  }
}

export function withTimes(feed:NewsFeed):NewsFeed {
  if(feed.synthetic!==false) return feed;
  return {...feed,groups:feed.groups.map(group=>{
    const a=group.canonical;
    const hit=eligible(a) && cache.get(a.url!);
    return hit && hit.title===a.title && Date.parse(hit.date)<=Date.parse(a.discoveredAt)
      ? {...group,canonical:{...a,publishedAt:hit.date}} : group;
  })};
}
