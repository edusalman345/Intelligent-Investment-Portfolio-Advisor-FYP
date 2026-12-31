import { z } from 'zod';
import type { FreeMarket } from '@ifms/contracts';

// No archive IDs, credentials, user-supplied symbols or ledger prices.
const stocks = ['OGDC','PSO','LUCK','HBL','SYS'];
const indices = [['KSE100','KSE100'],['ALLSHR','KSEALL']] as const;
const price = z.number().positive().max(1_000_000_000);
const volume = z.number().int().nonnegative().nullable();
const time = z.iso.datetime({offset:true}).refine(value => Date.parse(value) <= Date.now());
const quote = z.object({
  symbol:z.string(), price, timestamp:time, volume,
  delayed:z.literal(true), status:z.literal('delayed'), last_traded:z.iso.date(),
});
const series = z.object({
  symbol:z.string(), count:z.number().int(),
  data:z.array(z.object({date:z.iso.date(),open:price,high:price,low:price,close:price,volume})).max(31),
});
const batch = z.object({adjusted:z.literal(false),order:z.literal('oldest_first'),data:z.record(z.string(),z.unknown())});
const levels = z.object({data:z.array(z.object({index_id:z.string(),value:price,ts:time})).max(100)});
const day = 86_400_000;
const pakistanDate = (ms:number) => new Date(ms + 5 * 3_600_000).toISOString().slice(0,10);

async function request(path:string) {
  const response = await fetch('https://api.psxlens.com/v1/'+path,{
    redirect:'error',credentials:'omit',signal:AbortSignal.timeout(8000),
  });
  if (response.status !== 200 || !response.body) {
    if (response.status === 429 || response.status === 503) {
      const retry = response.headers.get('retry-after') ?? '';
      const until = /^\d+$/.test(retry) ? Date.now()+Number(retry)*1000 : Date.parse(retry);
      if (Number.isFinite(until)) nextRequest = Math.max(nextRequest,until);
    }
    await response.body?.cancel();
    throw new Error('Market feed unavailable');
  }
  const reader = response.body.getReader();
  const chunks:Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > 256*1024) throw new Error('Market response too large');
      chunks.push(result.value);
    }
  } finally { await reader.cancel(); }
  return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks))) as unknown;
}

function history(raw:unknown,symbol:string,start:string,end:string) {
  const parsed = series.safeParse(raw);
  if (!parsed.success || parsed.data.symbol !== symbol || parsed.data.data.length !== parsed.data.count) return [];
  const bars = parsed.data.data;
  // Reject the whole ambiguous series. Never project quote volume onto a daily bar.
  if (bars.some((b,i) => b.date < start || b.date > end || (i > 0 && b.date <= bars[i-1]!.date)
    || Math.min(b.open,b.close) < b.low || Math.max(b.open,b.close) > b.high)) return [];
  return bars.map(b=>({date:b.date,open:String(b.open),high:String(b.high),low:String(b.low),
    close:String(b.close),volume:b.volume === null ? null : String(b.volume)}));
}

async function load(start:string,end:string):Promise<FreeMarket> {
  const [prices,index,quotes] = await Promise.all([
    request('prices?symbols='+stocks.join(',')+'&limit=31&date_from='+start+'&date_to='+end)
      .then(v=>batch.parse(v).data).catch(()=>null),
    request('indices').then(v=>levels.parse(v).data).catch(()=>[]),
    Promise.all(stocks.map(symbol=>request('quotes/'+symbol).then(v=>quote.parse(v)).catch(()=>null))),
  ]);
  const collectedAt = new Date(Date.now()).toISOString();
  const rows:FreeMarket['rows'] = [];
  const unavailable:string[] = [];
  stocks.forEach((symbol,i)=>{
    const q = quotes[i];
    if (!q || q.symbol !== symbol || q.last_traded > pakistanDate(Date.parse(q.timestamp))) {
      unavailable.push(symbol);
      return;
    }
    rows.push({symbol,unit:'PKR',value:String(q.price),volume:q.volume === null ? null : String(q.volume),
      asOf:q.timestamp,lastTrade:q.last_traded,collectedAt,freshness:'delayed',
      historyCollectedAt:prices?.[symbol] ? collectedAt : null,history:history(prices?.[symbol],symbol,start,end)});
  });
  for (const [id,symbol] of indices) {
    const matches = index.filter(row=>row.index_id === id);
    const level = matches[0];
    if (!level || matches.length !== 1) { unavailable.push(symbol); continue; }
    rows.push({symbol,unit:'points',value:String(level.value),volume:null,
      asOf:level.ts,lastTrade:null,history:[],collectedAt,freshness:'delayed',historyCollectedAt:null});
  }
  if (!rows.length) throw new Error('Market feed unavailable');
  return {retrievedAt:collectedAt,rows,unavailable};
}

type Row = FreeMarket['rows'][number];
const ttl = 60_000;

export function fresh(row: Row, now: number) {
  const observed = Date.parse(row.asOf);
  return observed <= now && now-observed <= day && (!row.lastTrade || row.lastTrade >= pakistanDate(now-day));
}

// Keep original collection times. A retry never renews the lifetime of old data.
export function reconcile(previous: FreeMarket | undefined, incoming: FreeMarket, now: number): FreeMarket {
  const old = new Map(previous?.rows.map(row=>[row.symbol,row]));
  const rows = incoming.rows.map(row=>{
    const prior = old.get(row.symbol);
    if (!prior || now-Date.parse(prior.collectedAt)>=ttl) return row;
    const quote = Date.parse(prior.asOf)>Date.parse(row.asOf) ? prior : row;
    const retained = prior.historyCollectedAt && now-Date.parse(prior.historyCollectedAt)<ttl ? prior.history : [];
    const bars = new Map(retained.map(bar=>[bar.date,bar]));
    for (const bar of row.history) bars.set(bar.date,bar);
    return {...quote,history:[...bars.values()].sort((a,b)=>a.date.localeCompare(b.date)),
      historyCollectedAt:retained.some(b=>!row.history.some(n=>n.date===b.date)) ? prior.historyCollectedAt : row.historyCollectedAt};
  });
  for (const symbol of incoming.unavailable) {
    const prior = old.get(symbol);
    if (prior && now-Date.parse(prior.collectedAt)<ttl) rows.push({...prior,freshness:'stale'});
  }
  return {...incoming,rows};
}

// Overlap the last common session so corrections replace same-day bars.
// Refresh the full window before any retained history ages out.
export function incrementalStart(previous: FreeMarket | undefined, start: string, now: number) {
  const dates = stocks.map(symbol=>{
    const row = previous?.rows.find(r=>r.symbol===symbol);
    if (!row?.historyCollectedAt || now-Date.parse(row.historyCollectedAt)>=30_000) return start;
    return row.history.at(-1)?.date ?? start;
  });
  return dates.sort()[0]! > start ? dates[0]! : start;
}

let eviction: NodeJS.Timeout | undefined;
function expireCache() {
  if (!cache) return;
  const time = Date.now();
  const rows = cache.rows.filter(r=>time-Date.parse(r.collectedAt)<ttl).map(r=>
    r.historyCollectedAt && time-Date.parse(r.historyCollectedAt)>=ttl
      ? {...r,history:[],historyCollectedAt:null} : r);
  cache = rows.length ? {...cache,rows} : undefined;
  if (!cache) return;
  const earliest = Math.min(...rows.map(r=>Math.min(Date.parse(r.collectedAt),Date.parse(r.historyCollectedAt ?? r.collectedAt))));
  eviction = setTimeout(expireCache,Math.max(1,earliest+ttl-time));
  eviction.unref();
}

let nextRequest = 0;
let cache: FreeMarket | undefined;
let pending: Promise<FreeMarket> | undefined;
let failed = false;

export async function readFreeMarket(since?:string):Promise<FreeMarket> {
  const now = Date.now();
  const date = pakistanDate(now);
  const start = pakistanDate(now-29*day);
  const from = since ?? pakistanDate(now-6*day);
  if (!z.iso.date().safeParse(from).success || from < start || from > date) throw new RangeError('Invalid market window');
  if (!pending && now >= nextRequest) {
    nextRequest = now + 22_000;
    pending = load(incrementalStart(cache,start,now),date).then(result=>{
      cache = reconcile(cache,result,Date.now());
      clearTimeout(eviction);
      expireCache();
      failed = false;
      return cache;
    }).catch(()=>{
      failed = true;
      if (!cache) throw new Error('Market feed unavailable');
      return cache;
    }).finally(()=>{pending=undefined;});
  }
  const result = pending ? await pending : cache;
  const time = Date.now();
  if (!result || time-Date.parse(result.retrievedAt)>=ttl) {
    cache=undefined;
    throw new Error('Market feed cooling down');
  }
  const rows = result.rows.filter(row=>time-Date.parse(row.collectedAt)<ttl).map((row):Row=>({
    ...row,
    freshness:!failed && fresh(row,time) && !result.unavailable.includes(row.symbol) ? 'delayed' : 'stale',
    history:row.historyCollectedAt && time-Date.parse(row.historyCollectedAt)<ttl
      ? row.history.filter(bar=>bar.date>=from) : [],
  }));
  if (!rows.length) throw new Error('Market feed unavailable');
  return {...result,rows,unavailable:failed ? [...stocks,...indices.map(([,symbol])=>symbol)] : result.unavailable};
}
