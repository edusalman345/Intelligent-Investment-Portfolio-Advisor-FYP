import { sameStory } from './news-analysis.js';
import { z } from 'zod';
import type { NewsFeed, NewsActivityResult } from '@ifms/contracts';

const day = 86_400_000;
const requiredDays = 15;
const iso = z.iso.datetime({offset:true});
const pkt = (ms:number) => new Date(ms + 5 * 3_600_000).toISOString().slice(0,10);
function median(values:number[]) {
  const sorted = [...values].sort((a,b)=>a-b);
  const middle = sorted.length / 2;
  return (sorted[middle-1]! + sorted[middle]!) / 2;
}

// Internal evidence only. A completed poll does not certify full publication-day coverage.
// Each source must independently cover the whole day, including dates with no stories.
interface Coverage {
  cutoff:string;
  completeDaysBySource:ReadonlyMap<string,ReadonlySet<string>>;
}

// Operator-reviewed evidence for a fixed local snapshot, never an HTTP parameter.
// Missing or invalid evidence must leave the ordinary counts available.
export function reviewedCoverage(raw:string|undefined,now=Date.now()):Coverage|undefined {
  if (!raw || process.env.NODE_ENV==='production') return;
  try {
    const input=z.strictObject({
      cutoff:iso, sources:z.array(z.strictObject({
        id:z.string().min(1), days:z.array(z.iso.date()).length(requiredDays),
      })).min(1),
    }).parse(JSON.parse(raw));
    if (Date.parse(input.cutoff)>now) return;
    const map=new Map(input.sources.map(s=>[s.id,new Set(s.days)]));
    if (map.size!==input.sources.length) return;
    return {cutoff:input.cutoff,completeDaysBySource:map};
  } catch { return; }
}

export function newsActivity(feed:NewsFeed, coverage?:Coverage):NewsActivityResult | null {
  if (feed.synthetic !== false) return null;
  const days = new Map<string, {date:string; count:number; symbols:Set<string>}>();
  const seen = new Set<string>();
  const urls = new Set<string>();
  const assets = new Map(feed.assets.map(a=>[a.id,a.symbol]));
  const sources = new Set(feed.sources.map(s=>s.id));
  const cutoff = coverage ? Date.parse(iso.parse(coverage.cutoff)) : Infinity;
  let dated=0;
  for (const {canonical:a} of feed.groups) {
    if (!sources.has(a.sourceId) || seen.has(a.id) || (a.url && urls.has(a.url))) continue;
    if (!iso.safeParse(a.ingestedAt).success || Date.parse(a.ingestedAt)>cutoff) continue;
    seen.add(a.id);
    if (a.url) urls.add(a.url);
    if (!a.publishedAt || !iso.safeParse(a.publishedAt).success || !iso.safeParse(a.discoveredAt).success ||
        Date.parse(a.publishedAt)>Date.parse(a.discoveredAt) || Date.parse(a.discoveredAt)>Date.parse(a.ingestedAt)) continue;
    const date = pkt(Date.parse(a.publishedAt));
    const row = days.get(date) ?? {date,count:0,symbols:new Set<string>()};
    row.count++;
    dated++;
    for (const id of a.assetIds) {
      const symbol=assets.get(id);
      if (symbol) row.symbols.add(symbol);
    }
    days.set(date,row);
  }
  const latest=[...days.values()].sort((a,b)=>b.date.localeCompare(a.date))[0];
  const result:NewsActivityResult = {
    stories:seen.size, dated, observedDays:days.size, requiredDays, completeDays:0, evidence:null,
    latest:latest ? {...latest,symbols:[...latest.symbols].sort()} : null,
  };
  if (!coverage || !sources.size || sources.size!==coverage.completeDaysBySource.size ||
      dated!==seen.size) return result;
  const dates:string[]=[];
  for (let offset=1;offset<=requiredDays;offset++) {
    const date=pkt(cutoff-offset*day);
    if (![...sources].every(id=>coverage.completeDaysBySource.get(id)?.has(date))) break;
    dates.unshift(date);
  }
  result.completeDays=dates.length;
  if (dates.length<requiredDays) return result;
  const counts=dates.map(date=>days.get(date)?.count ?? 0);
  const history=counts.slice(0,-1);
  if (!history.some(Boolean)) return result;
  const priorMedian=median(history);
  const mad=median(history.map(n=>Math.abs(n-priorMedian)));
  // Same robust scale as the existing detector. Exclude the target day from fitting.
  const score=(counts.at(-1)!-priorMedian)/Math.max(1.4826*mad,0.1*priorMedian,0.5);
  const previousWeek=counts.slice(1,8).reduce((sum,n)=>sum+n,0);
  const recentWeek=counts.slice(8).reduce((sum,n)=>sum+n,0);
  const delta=(recentWeek-previousWeek)/Math.max(previousWeek,1);
  const end=dates.at(-1)!;
  result.evidence={
    start:dates[0]!,end,dailyCounts:counts,symbols:[...days.get(end)?.symbols ?? []].sort(),
    priorMedian,score,flagged:Math.abs(score)>=3,previousWeek,recentWeek,
    direction:Math.abs(delta)<0.15 ? 'Stable' : delta>0 ? 'Increasing' : 'Decreasing',
  };
  return result;
}

// Conditional sample. A date enters only when at least one distinct story was
// observed in that scope. No missing dates are filled. Keep the full-day
// estimator above separate, including its operator-reviewed coverage gate.
export function observedActivity(feed:NewsFeed, extra:readonly {
  title:string;url:string;publishedAt:string;assetIds:readonly string[];
}[], now=Date.now()):NonNullable<NewsActivityResult['sample']>{
  const offset=5*3600000;
  const end=Math.floor((now-12*3600000+offset)/day)*day-offset;
  const sources=new Set<string>();
  const rows:{title:string;url?:string;assetIds:string[];sourceDate:string}[]=[];
  const allowed=new Set(feed.sources.map(s=>s.id));
  const ids=new Set<string>();
  const candidates=feed.groups.flatMap(({canonical:a})=>{
    if(!allowed.has(a.sourceId)||ids.has(a.id)||!a.publishedAt||
      !(Date.parse(a.publishedAt)<=Date.parse(a.discoveredAt)&&Date.parse(a.discoveredAt)<=Date.parse(a.ingestedAt)&&Date.parse(a.ingestedAt)<=now))return [];
    ids.add(a.id);
    return [{...a,publishedAt:a.publishedAt}];
  });
  for(const a of [...candidates,...extra.map(item=>({...item,sourceId:'gnews'}))]){
    if(!iso.safeParse(a.publishedAt).success)continue;
    const t=Date.parse(a.publishedAt);
    if(t<now-30*day||t>=end)continue;
    const row={...a,sourceDate:pkt(t)};
    const duplicate=rows.find(r=>sameStory(r,row));
    if(duplicate){
      // Retain issuer evidence across alternate reports of one canonical URL.
      duplicate.assetIds=[...new Set([...duplicate.assetIds,...row.assetIds])];
      continue;
    }
    sources.add(a.sourceId);
    rows.push({...row,assetIds:[...row.assetIds]});
  }
  const scopes=[{id:'',symbol:'All'},...feed.assets].map(({id,symbol})=>{
    const counts=new Map<string,number>();
    for(const row of rows)if(!id||row.assetIds.includes(id))
      counts.set(row.sourceDate,(counts.get(row.sourceDate)??0)+1);
    const days=[...counts].sort(([a],[b])=>a.localeCompare(b)).slice(-8).map(([date,count])=>({date,count}));
    if(days.length<8)return {symbol,days,evidence:null};
    const values=days.map(d=>d.count);
    const middle=(v:number[])=>[...v].sort((a,b)=>a-b)[3]!;
    const history=values.slice(0,7);
    const baseline=middle(history);
    const mad=middle(history.map(n=>Math.abs(n-baseline)));
    const score=(values[7]!-baseline)/Math.max(1,1.4826*mad);
    const prior=values.slice(0,4).reduce((a,b)=>a+b);
    const recent=values.slice(4).reduce((a,b)=>a+b);
    const change=(recent-prior)/prior;
    const direction=Math.abs(change)<0.15?'Stable' as const:change>0?'Increasing' as const:'Decreasing' as const;
    return {symbol,days,evidence:{median:baseline,mad,score,flagged:Math.abs(score)>=3,prior,recent,change,direction}};
  });
  return {version:'observed-counts-v1',searchStatus:null,cutoff:new Date(end).toISOString(),sources:[...sources],scopes};
}
