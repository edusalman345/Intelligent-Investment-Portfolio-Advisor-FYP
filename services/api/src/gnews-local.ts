import { isAbsolute } from 'node:path';
import type { GNewsView, NewsFeed } from '@ifms/contracts';
import { Budget, GNews } from './gnews.js';
import { newsActivity } from './news-activity.js';
import { assets } from './news-feed.js';
import { detectEvents, relateEvents } from './events-detect.js';
import { transientScores } from './sentiment.js';

let provider:GNews|undefined;
let view:GNewsView|null=null;
let running:Promise<void>|undefined;
let expires=0;
export function gnewsView(){
  if(!provider)return null;

  const base=view && expires>Date.now()?view:{rows:[],observedDays:0};
  return {...base,finished:!running&&provider.finished&&expires>Date.now(),usage:provider.usage(),updated:view?.updated??null,status:running?'Collecting':provider.status};
}

export async function analyze(data:ReturnType<GNews['snapshot']>,score=transientScores):Promise<GNewsView>{
  const feed:NewsFeed={synthetic:false,assets,categories:[],
    sources:[{id:'gnews',name:'GNews',description:'Delayed headline search',health:'ready'}],
    groups:data.rows.map(canonical=>({canonical,duplicates:[]}))};
  const scores=await score(data.rows).catch(()=>new Map());
  const events=detectEvents(feed,new Date().toISOString(),scores);
  const links=relateEvents(events.map(r=>r.event),data.rows);
  return {...data,observedDays:newsActivity(feed)!.observedDays,
    rows:data.rows.map(a=>({
      title:a.title,url:a.url,publisher:a.publisher,publishedAt:a.publishedAt,category:a.category,assetIds:a.assetIds,
      sentiment:scores.get(a.id)?.label??null,
      events:events.filter(r=>r.articleId===a.id).map(({event:e})=>({
        name:e.status==='identified'?e.classifications.map(c=>c.label).join(', '):'Insufficient evidence',
        significance:e.significance.score,related:links.filter(l=>l.fromEventId===e.id||l.toEventId===e.id).length,
      })),
    }))};
}

export function refreshGNews(manual=false){
  const client=provider;
  if(!client)return;
  running??=client.collect(manual).then(async()=>{
    const snap=client.snapshot();
    view=await analyze(snap);
    expires=Math.min(Date.now()+86400000,...snap.rows.map(a=>Date.parse(a.ingestedAt)+86400000));
  }).catch(()=>{client.finished=false;client.status='GNews analysis unavailable';}).finally(()=>{running=undefined;});
  return running;
}

export function startGNews(config:{host:string;nodeEnv:string}){
  const key=process.env.GNEWS_API_KEY?.trim();
  delete process.env.GNEWS_API_KEY;
  const file=process.env.IIPA_GNEWS_ACCOUNTING;
  if(config.nodeEnv!=='development'||config.host!=='127.0.0.1'||process.env.IIPA_NEWS_MODE!=='pakistan-public'||
    process.env.CI||!key||!file||!isAbsolute(file))return;
  try{
    provider=new GNews(new Budget(file),key);
    void refreshGNews();
    return setInterval(()=>void refreshGNews(),4*3600000).unref();
  }catch{process.stderr.write('GNews unavailable. Check private accounting storage.\n');return;}
}
