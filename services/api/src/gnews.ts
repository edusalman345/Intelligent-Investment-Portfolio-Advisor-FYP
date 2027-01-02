import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { financialCategory, issuerLinks, sameStory } from './news-analysis.js';

export const limits = {company:30, general:10, history:40, manual:20};
type Bucket = keyof typeof limits;
const day=86400000, hour=3600000;
const queries = {
  OGDC:'"Oil and Gas Development Company" OR "Oil & Gas Development Company" OR OGDCL OR OGDC',
  PSO:'"Pakistan State Oil" OR (PSO AND Pakistan)',
  LUCK:'"Lucky Cement" OR "PSX: LUCK"',
  HBL:'"Habib Bank Limited" OR "Habib Bank Ltd" OR (HBL AND Pakistan)',
  SYS:'("Systems Limited" OR "Systems Ltd" OR "PSX: SYS") AND (Pakistan OR PSX OR Karachi OR Lahore)',
  general:'"Pakistan Stock Exchange" OR "State Bank of Pakistan" OR "KSE-100" OR "Pakistan economy" OR "Pakistan inflation" OR "Pakistan stocks" OR "Pakistani rupee"',
};
const iso=(n:number)=>new Date(n).toISOString();
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const stamp=z.iso.datetime({offset:true});
const pageSchema=z.object({
  totalArticles:z.number().int().nonnegative(),
  articles:z.array(z.object({
    title:z.string().trim().min(1).max(512), publishedAt:stamp,
    description:z.string().max(5000).nullish(),url:z.url({protocol:/^https$/}),source:z.object({name:z.string().trim().min(1).max(150)}),
  })).max(10),
});

export function normalize(input:unknown,from:number,to:number,now:number) {
  const {totalArticles,articles}=pageSchema.parse(input);
  const rows=articles.map(a=>{
    const time=Date.parse(a.publishedAt);
    const u=new URL(a.url);
    if (!Number.isFinite(time)||time<from||time>to||time>now||u.username||u.password)
      throw Error('Invalid metadata');
    u.hash='';
    for(const key of [...u.searchParams.keys()]) if(/^(utm_|fbclid$|gclid$)/i.test(key))u.searchParams.delete(key);
    // Discovery alone never assigns a company. Discard the excerpt after identity checks.
    const evidence=a.title+' '+(a.description??'');
    const domestic=/\b(?:Pakistan|Pakistani|PSX|Karachi|Lahore|PKR|KSE-100)\b/i.test(evidence);
    const linked=[...issuerLinks(evidence),...issuerLinks(a.description??'')];
    const links=[...new Map(linked.map(entry=>[entry[0],entry])).values()].filter(([symbol,pattern])=>{
      if(symbol==='HBL' && /\b(?:PSL|cricket|tournament)\b/i.test(evidence))return false;
      if(symbol==='SYS' && !domestic)return false;
      return pattern.test(evidence)||domestic;
    });
    return {id:'gn-'+digest(u.href),title:a.title,url:u.href,publisher:a.source.name,
      publishedAt:iso(time),sourceDate:iso(time+5*hour).slice(0,10),
      ingestedAt:iso(now),discoveredAt:iso(now),sourceId:'gnews',summary:'',
      category:financialCategory(a.title),assetIds:links.map(l=>l[0]),sectors:links.map(l=>l[2])};
  });
  return {totalArticles,rows};
}
export type Item=ReturnType<typeof normalize>['rows'][number];

// No provider data or keys on disk. Cross-process slot reservation precedes network I/O.
export class Budget {
  private db:DatabaseSync;
  constructor(file:string) {
    this.db=new DatabaseSync(file);
    this.db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS attempts(at INTEGER, bucket TEXT); CREATE TABLE IF NOT EXISTS holds(until_ms INTEGER)');
  }
  usage(now:number) {
    const start=Math.floor(now/day)*day;
    const result={company:0,general:0,manual:0,history:0};
    for(const row of this.db.prepare('SELECT bucket,count(*) AS n FROM attempts WHERE at>=? GROUP BY bucket').all(start))
      result[row.bucket as Bucket]=Number(row.n);
    return result;
  }
  hold(until:number) {this.db.prepare('INSERT INTO holds VALUES (?)').run(until);}
  take(bucket:Bucket,now:number) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      if(this.db.prepare('SELECT 1 FROM holds WHERE until_ms>?').get(now))return 'paused';
      if(this.usage(now)[bucket]>=limits[bucket])return 'budget';
      if(this.db.prepare('SELECT 1 FROM attempts WHERE at>?').get(now-1100))return 'pace';
      this.db.prepare('INSERT INTO attempts VALUES (?,?)').run(now,bucket);
      return 'ok';
    } finally {this.db.exec('COMMIT');}
  }
  close(){this.db.close();}
}

export class GNews {
  private running?:Promise<void>;
  private cache=new Map<string,Item>();
  private cursor=new Map<string,number>();
  private backfilled=new Map<string,number>();
  private last=0;
  status='Waiting';
  finished=false;
  constructor(private budget:Budget,private key:string,private send=fetch,
    private clock=Date.now,private sleep=async()=>{await wait(2000);}){}
  usage(){return this.budget.usage(this.clock());}
  snapshot(){
    const now=this.clock();
    const rows:Item[]=[];
    for(const [id,r] of this.cache){
      if(Date.parse(r.publishedAt)<now-30*day || Date.parse(r.ingestedAt)<now-day) this.cache.delete(id);
      else if(!rows.some(x=>sameStory(x,r)))rows.push(r);
    }
    return {rows:rows.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)),usage:this.budget.usage(now),
      status:this.status,updated:this.last?iso(this.last):null};
  }
  collect(manual=false){
    if(!this.running)this.running=this.run(manual).catch(()=>{this.status='Incomplete response or provider unavailable';})
      .finally(()=>{delete this.running;});
    return this.running;
  }
  private async run(manual:boolean){
    this.finished=false;
    const end=this.clock()-12*hour-60000;
    const needsHistory=(id:string)=>this.clock()-(this.backfilled.get(id)??0)>=20*hour;
    const work=Object.entries(queries).map(([symbol,q])=>({
      symbol,q,backfill:needsHistory(symbol),from:Math.max(end-29*day-11*hour,(needsHistory(symbol)?0:this.cursor.get(symbol)??0)-hour),
      page:1,seen:new Set<string>(),total:-1,
    }));
    let incomplete=false;
    let sent=false;
    this.status='Collecting';
    while(work.length){
      const job=work.shift()!;
      const {symbol,q,from,page}=job;
      const bucket=manual?'manual':page>1?'history':symbol==='general'?'general':'company';
      const params=new URLSearchParams({q,lang:'en',in:'title,description',sortby:'publishedAt',
        max:'10',from:iso(from),to:iso(end),page:String(page)});
      // Space requests after the previous response as well as across processes.
      if(sent)await this.sleep();
      let slot=this.budget.take(bucket,this.clock());
      if(slot==='pace'){await this.sleep();slot=this.budget.take(bucket,this.clock());}
      if(slot==='budget' && !manual){incomplete=true;continue;}
      if(slot!=='ok'){this.status='Incomplete search: '+slot;return;}
      sent=true;
      const r=await this.send('https://gnews.io/api/v4/search?'+params,{
        headers:{'X-Api-Key':this.key},redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000),
      });
      if(r.status!==200){
        await r.body?.cancel();
        const retry=r.headers.get('retry-after')??'';
        const now=this.clock();
        const until=/^\d+$/.test(retry)?now+Number(retry)*1000:Date.parse(retry);
        if([401,403,429,503].includes(r.status))this.budget.hold(Math.max(now+60000,
          Number.isFinite(until)?until:r.status===403?(Math.floor(now/day)+1)*day:now+15*60000));
        this.status='Incomplete search: HTTP '+r.status;
        return;
      }
      const {totalArticles,rows}=normalize(await r.json(),from,end,this.clock());
      if(rows.some(row=>[row.title,row.publisher,row.url].some(field=>field.includes(this.key))))throw Error('Invalid provider response');
      if(job.total===-1)job.total=totalArticles;
      if(job.total!==totalArticles||rows.length!==Math.min(10,totalArticles-10*(page-1))){
        incomplete=true;continue;
      }
      for(const row of rows){
        job.seen.add(row.id);
        if(symbol==='general'||row.assetIds.length){
          const existing=this.cache.get(row.id);
          if(existing && existing.publishedAt!==row.publishedAt){incomplete=true;continue;}
          this.cache.set(row.id,row);
        }
      }
      if(job.seen.size!==10*(page-1)+rows.length){incomplete=true;continue;}
      if(page*10<totalArticles){
        if(page<100)work.push({...job,page:page+1});
        else incomplete=true;
      } else {
        this.cursor.set(symbol,end);
        if(job.backfill)this.backfilled.set(symbol,this.clock());
      }
    }
    this.last=this.clock();

    this.finished=!incomplete;
    this.status=incomplete?'Partial search':'Search finished. Publication coverage unverified';
  }
}
