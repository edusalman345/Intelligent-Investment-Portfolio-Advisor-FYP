import { useDelayedWindow } from './useDelayedWindow';
import { useCallback, useEffect, useState } from 'react';
import type { FreeAnnouncement, FreeMarket, PakistanAccess } from '@ifms/contracts';
import { api } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Field, Notice, Panel } from '../ui';

const pkt = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'});
const day = (daysAgo:number) => new Date(Date.now()+18000000-daysAgo*86400000).toISOString().slice(0,10);

export function PakistanSources() {
  const { session } = useAuth();
  return session.user?.role === 'ADMIN' ? <Sources key={session.user.id}/> : null;
}

function useBeforeCutoff(until?: string) {
  const [now,update] = useState(Date.now);
  const end = Date.parse(until ?? '');
  useEffect(()=>{
    if (!(end > now)) return;
    const timer = window.setTimeout(()=>update(Date.now()),Math.min(60000,Math.max(1,end-Date.now())));
    return ()=>window.clearTimeout(timer);
  },[end,now]);
  return now < end;
}

function Sources() {
  const load = useCallback(()=>api.get<PakistanAccess|null>('market/pakistan'),[]);
  const {data} = useResource(load);
  const market = useBeforeCutoff(data?.marketUntil);
  const announcements = useBeforeCutoff(data?.announcementsUntil);
  if (!data) return null;
  return <Panel title="Pakistan market updates" subtitle="Delayed data for private academic review. Valuation requires separate permission.">
    {data.market && market ? <Delayed/> : <p>Delayed quotes and recent bars require separate display permission.</p>}
    {data.announcements && announcements ? <Announcements/> : <p>Company announcements require separate display permission.</p>}
    <a className="text-link" href="https://psxlens.com/license" target="_blank" rel="noopener noreferrer">Data by PSX Lens (psxlens.com)</a>
  </Panel>;
}

function Delayed() {
  const [since,setSince] = useState(()=>day(6));
  const [requested,request] = useState(since);
  const load = useCallback(()=>api.get<FreeMarket>('market/pakistan/market?since='+requested),[requested]);
  const {data,error,loading,refresh} = useResource(load);
  const visible = useDelayedWindow(data,refresh);
  return <>
    <form onSubmit={event=>{event.preventDefault(); if (since === requested) refresh(); else request(since);}}>
      <Field label="Daily bars from (PKT)"><input type="date" value={since} required min={day(29)} max={day(0)}
        onChange={event=>setSince(event.target.value)}/></Field>
      <button className="button button-secondary" disabled={loading}>Refresh delayed data</button>
    </form>
    {loading ? <p>Checking delayed prices...</p> : error ? <Notice>{error}</Notice> : !visible ? <Notice>Delayed data expired. Refresh for a new observation.</Notice> : data && <>
      <p>Retrieved {pkt.format(new Date(data.retrievedAt))} PKT. Quotes older than 24 hours or retained after an outage are stale.</p>
      {data.unavailable.length > 0 && <Notice>Unavailable on latest request: {data.unavailable.join(', ')}</Notice>}
      <div className="table-scroll"><table><thead><tr>
        <th>Instrument</th><th>Delayed value</th><th>Quote volume</th><th>As of (PKT)</th><th>Last trade</th><th>Collected (PKT)</th><th>Status</th>
      </tr></thead><tbody>{data.rows.map(row=><tr key={row.symbol}>
        <td>{row.symbol}</td><td>{row.value} {row.unit}</td><td>{row.volume ?? 'Unavailable'}</td>
        <td>{pkt.format(new Date(row.asOf))}</td><td>{row.lastTrade ?? 'Unavailable'}</td>
        <td>{pkt.format(new Date(row.collectedAt))}</td><td>{row.freshness === 'stale' ? 'Stale' : 'Delayed'}</td>
      </tr>)}</tbody></table></div>
      {data.rows.filter(row=>row.unit==='PKR').map(row=><details key={row.symbol}>
        <summary>{row.symbol} daily bars from {requested} ({row.history.length})</summary>
        {row.history.length ? <div className="table-scroll"><table>
          <caption>Unadjusted PKR prices and daily share volume</caption>
          <thead><tr><th>Date</th><th>Open</th><th>High</th><th>Low</th><th>Close</th><th>Volume</th></tr></thead>
          <tbody>{row.history.map(bar=><tr key={bar.date}><td>{bar.date}</td><td>{bar.open}</td><td>{bar.high}</td>
            <td>{bar.low}</td><td>{bar.close}</td><td>{bar.volume ?? 'Unavailable'}</td></tr>)}</tbody>
        </table></div> : <p>No verified daily bars available.</p>}
      </details>)}
    </>}
  </>;
}

function Announcements() {
  const load = useCallback(()=>api.get<FreeAnnouncement[]>('market/pakistan/announcements'),[]);
  const {data,error,loading,refresh} = useResource(load);
  return <details><summary>Company announcements</summary>
    <button className="inline-button" disabled={loading} onClick={refresh}>Refresh announcements</button>
    {loading ? <p>Checking announcements...</p> : error ? <Notice>{error}</Notice> :
      data?.length ? <ul>{data.map((item,i)=><li key={i}>{item.date} | {item.symbol} | {item.url
        ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</li>)}</ul>
        : <p>No verified announcements available.</p>}
  </details>;
}
