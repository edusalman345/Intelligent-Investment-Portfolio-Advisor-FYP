import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFreeMarket, reconcile, fresh, incrementalStart } from '../src/psx-free.js';

test('free EOD lookup batches requests, validates dates, identities and bars, and preserves unavailable fields',async t=>{
  let now = Date.parse('2025-01-02T20:15:00Z');
  t.mock.method(Date,'now',()=>now);
  const date = '2025-01-02';
  const timestamp = date+'T11:00:00Z';
  const bar = {date,open:10,high:12,close:11,low:9,volume:0};
  const mock = t.mock.method(globalThis,'fetch',async (path:string,options:RequestInit)=>{
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    assert.ok(path.startsWith('https://api.psxlens.com/v1/'));
    const symbol = path.split('/').at(-1)!;
    if (symbol === 'indices') return Response.json({data:[{index_id:'ALLSHR',value:10,ts:timestamp}]});
    if (path.includes('/prices?')) return Response.json({adjusted:false,order:'oldest_first',data:{
      PSO:{symbol:'PSO',count:1,data:[bar]},
      HBL:{symbol:'HBL',count:1,data:[{...bar,high:9}]},
      SYS:{symbol:'SYS',count:2,data:[bar,bar]},
    }});
    if (symbol === 'LUCK') return new Response(null,{status:429,headers:{'Retry-After':'120'}});
    return Response.json({symbol:symbol === 'OGDC' ? 'OTHER':symbol,price:11,timestamp,
      last_traded:date,volume:null,status:'delayed',delayed:true});
  });
  await assert.rejects(readFreeMarket('2025-01-04'),RangeError);
  await assert.rejects(readFreeMarket('2024-12-01'),RangeError);
  assert.equal(mock.mock.callCount(),0);
  const [data,today] = await Promise.all([readFreeMarket(date),readFreeMarket('2025-01-03')]);
  assert.deepEqual(data.unavailable,['OGDC','LUCK','KSE100']);
  assert.deepEqual(data.rows.map(r=>[r.symbol,r.history.length]),[['PSO',1],['HBL',0],['SYS',0],['KSEALL',0]]);
  assert.equal(data.rows[0]?.volume,null);
  assert.equal(data.rows[0]?.history[0]?.volume,'0');
  assert.equal(data.rows[3]?.unit,'points');
  assert.equal(today.rows[0]?.history.length,0);
  const stock=data.rows[0]!;
  assert.equal(stock.freshness,'delayed');
  assert.equal(fresh(stock,now+86400000),false);
  const complete = {...data,rows:['OGDC','PSO','HBL','SYS','LUCK'].map(symbol=>({...stock,symbol}))};
  assert.equal(incrementalStart(complete,'2024-12-05',now+25000),date);
  assert.equal(incrementalStart(complete,'2024-12-05',now+50000),'2024-12-05');
  assert.equal(incrementalStart(data,'2024-12-05',now+25000),'2024-12-05');
  const repeat=reconcile(data,data,now+1000);
  assert.deepEqual(repeat.rows.map(row=>row.history),data.rows.map(row=>row.history));
  const failed=reconcile(data,{...data,rows:[],unavailable:['PSO']},now+1000);
  assert.equal(failed.rows[0]?.freshness,'stale');
  assert.equal(failed.rows[0]?.history[0]?.volume,'0');
  assert.equal(reconcile(data,{...data,rows:[],unavailable:['PSO']},now+60000).rows.length,0);
  now += 61_000;
  await assert.rejects(readFreeMarket(),/cooling down/);
  assert.equal(mock.mock.callCount(),7);
});
