import { z } from 'zod';
import type { FreeMarket } from '@ifms/contracts';

// No archive IDs, credentials, user-supplied symbols or ledger prices.
const stocks = ['OGDC','PSO','LUCK','HBL','SYS'];
const indices = [['KSE100','KSE100'],['ALLSHR','KSEALL']] as const;
const price = z.number().positive().max(1_000_000_000);
const volume = z.number().int().nonnegative();
const time = z.iso.datetime({offset:true}).refine(value => Date.parse(value) <= Date.now());
const quote = z.object({
  symbol:z.string(), price, timestamp:time, volume:volume.nullable(),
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
    close:String(b.close),volume:String(b.volume)}));
}

async function load(start:string,end:string):Promise<FreeMarket> {
  const [prices,index,quotes] = await Promise.all([
    request('prices?symbols='+stocks.join(',')+'&limit=31&date_from='+start+'&date_to='+end)
      .then(v=>batch.parse(v).data).catch(()=>null),
    request('indices').then(v=>levels.parse(v).data).catch(()=>[]),
    Promise.all(stocks.map(symbol=>request('quotes/'+symbol).then(v=>quote.parse(v)).catch(()=>null))),
  ]);
  const rows:FreeMarket['rows'] = [];
  const unavailable:string[] = [];
  stocks.forEach((symbol,i)=>{
    const q = quotes[i];
    if (!q || q.symbol !== symbol || q.last_traded > pakistanDate(Date.parse(q.timestamp))) {
      unavailable.push(symbol);
      return;
    }
    rows.push({symbol,unit:'PKR',value:String(q.price),volume:q.volume === null ? null : String(q.volume),
      asOf:q.timestamp,lastTrade:q.last_traded,history:history(prices?.[symbol],symbol,start,end)});
  });
  for (const [id,symbol] of indices) {
    const matches = index.filter(row=>row.index_id === id);
    const level = matches[0];
    if (!level || matches.length !== 1) { unavailable.push(symbol); continue; }
    rows.push({symbol,unit:'points',value:String(level.value),volume:null,
      asOf:level.ts,lastTrade:null,history:[]});
  }
  if (!rows.length) throw new Error('Market feed unavailable');
  return {retrievedAt:new Date().toISOString(),rows,unavailable};
}

// Share one short-lived batch across sessions and incremental date filters.
let nextRequest = 0;
let cache:{date:string;expires:number;result:Promise<FreeMarket>} | undefined;
export async function readFreeMarket(since?:string):Promise<FreeMarket> {
  const now = Date.now();
  const date = pakistanDate(now);
  const start = pakistanDate(now-29*day);
  const from = since ?? pakistanDate(now-6*day);
  if (!z.iso.date().safeParse(from).success || from < start || from > date) throw new RangeError('Invalid market window');
  if (now >= nextRequest) {
    nextRequest = now + 60_000;
    cache = {date,expires:now+60_000,result:load(start,date)};
  }
  if (!cache || cache.date !== date || now >= cache.expires) throw new Error('Market feed cooling down');
  const result = await cache.result;
  return {...result,rows:result.rows.map(row=>({...row,history:row.history.filter(bar=>bar.date>=from)}))};
}
