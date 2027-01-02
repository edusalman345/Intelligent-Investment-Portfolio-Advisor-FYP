import { useEffect,useState } from 'react';
import type { GNewsView } from '@ifms/contracts';
import { api } from '../api';
import { Panel } from '../ui';

export function GNewsPanel({operator}:{operator:boolean}){
  const [data,set]=useState<GNewsView|null>(null);
  const [error,fail]=useState(false);
  const [busy,pending]=useState(false);
  const [symbol,filter]=useState('');
  useEffect(()=>{
    let active=true;
    const read=()=>api.get<GNewsView|null>('news/gnews').then(d=>{
      if(active){set(d);fail(false);}
    }).catch(()=>{if(active)fail(true);});
    void read();
    const timer=setInterval(()=>void read(),data?.status==='Collecting'?4000:60000);
    return ()=>{active=false;clearInterval(timer);};
  },[data?.status]);
  if(!data)return error?<p>GNews unavailable</p>:null;
  const rows=data.rows.filter(a=>!symbol||a.assetIds.includes(symbol));
  return <Panel title="GNews | Pakistan" subtitle="Delayed at least 12 hours. Issuer mentions may come from descriptions. Sentiment covers the headline only. Claims are unconfirmed.">
    <p role="status">{error?'Refresh failed. Previous results shown.':data.status} &middot; {data.rows.length} stories across {data.observedDays} observed dates.
      Insufficient evidence for 15 complete days. See Intelligence for observed-date activity.</p>
    {operator && <><p>Daily requests (UTC) &middot; Companies {data.usage.company}/30 &middot; General {data.usage.general}/10 &middot; History {data.usage.history}/40 &middot; Manual {data.usage.manual}/20</p>
      <button className="button button-secondary" disabled={busy||data.status==='Collecting'||data.usage.manual>=20} onClick={async()=>{
        pending(true);
        try{set(await api.post<GNewsView>('news/gnews',{}));fail(false);}
        catch{fail(true);}finally{pending(false);}
      }}>Collect GNews</button></>}
    <label> Filter GNews <select value={symbol} onChange={e=>filter(e.target.value)}>
      <option value="">All ({data.rows.length})</option>
      {['OGDC','PSO','LUCK','HBL','SYS'].map(s=><option key={s} value={s}>{s} ({data.rows.filter(a=>a.assetIds.includes(s)).length})</option>)}
    </select></label>
    <details><summary>View {rows.length} delayed headlines</summary>
      {rows.map(a=><article key={a.url}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.title}</a>
        <p>{a.publisher} via GNews &middot; {a.publishedAt} &middot; {a.assetIds.join(', ')} &middot; {a.category} &middot; fpb-v1 {a.sentiment??'unavailable'}</p>
        {a.events.map((e,i)=><p key={i}>{e.name} &middot; Significance {e.significance===null?'unavailable':Math.round(100*e.significance)+'/100'} &middot; {e.related} related</p>)}
      </article>)}
    </details>
  </Panel>;
}
