import { useCallback, useState } from 'react';
import type { PsxArchive } from '@ifms/contracts';
import { ArchiveChart } from '../charts';
import { api } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Badge, Field, Notice, Panel } from '../ui';

export function PsxHistory() {
  const { session } = useAuth();
  return session.user?.role === 'ADMIN' ? <Archive key={session.user.id}/> : null;
}

function Archive() {
  const [asset, choose] = useState('');
  const [from,setFrom] = useState('');
  const [to,setTo] = useState('');
  const [range,apply] = useState({from:'',to:''});
  const invalid = Boolean(from && to && from > to);
  const params = new URLSearchParams();
  if (asset) params.set('asset',asset);
  if (range.from) params.set('from',range.from);
  if (range.to) params.set('to',range.to);
  const path = 'market/psx-history' + (params.size ? '?' + params.toString() : '');
  const load = useCallback(async () => ({ requested:path, archive:await api.get<PsxArchive | null>(path) }), [path]);
  const { data: result, error, loading, refresh } = useResource(load);
  if (error) return <Notice>PSX archive unavailable. <button className="inline-button" onClick={refresh}>Retry</button></Notice>;
  const data = result?.requested === path ? result.archive : null;
  if (loading || !data) return null;
  const current = asset ? data.instruments.find(row => row.id === asset) : data.instruments[0];
  const latest = data.observations[0];
  return <Panel title="PSX historical data" subtitle="Historical observations only. Excluded from live quotes and portfolio valuation."
    action={current && <Badge>{current.synthetic ? 'Synthetic archive' : 'PSX archive'}</Badge>}>
    <Field label="Historical instrument"><select value={current?.id ?? ''} onChange={event => choose(event.target.value)}>
      {!current && <option value="">Select an available instrument</option>}
      {data.instruments.map(row => <option key={row.id} value={row.id}>{row.symbol}</option>)}
    </select></Field>
    <form onSubmit={event=>{event.preventDefault(); if (!invalid) apply({from,to});}}>
      <div className="form-grid">
        <Field label="Historical from"><input type="date" value={from} onChange={event=>setFrom(event.target.value)}/></Field>
        <Field label="Historical to"><input type="date" value={to} onChange={event=>setTo(event.target.value)}/></Field>
      </div>
      {invalid && <Notice>The start must not follow the end.</Notice>}
      <div className="form-actions">
        <button className="button button-secondary" type="button" onClick={()=>{setFrom('');setTo('');apply({from:'',to:''});}}>All dates</button>
        <button className="button button-primary" type="submit" disabled={invalid}>Apply range</button>
      </div>
    </form>
    {current && latest ? <>
      <p>Latest available trading date <strong>{latest.date}</strong></p>
      <p>{data.observations.length} observations in the selected interval. Dates are inclusive.
        {data.observations.length === 1500 && ' Only the newest 1,500 observations are displayed. Narrow the range to see earlier dates.'}</p>
      <ArchiveChart observations={data.observations} equity={current.series === 'STOCKWISE'} symbol={current.symbol}/>
      <div className="table-scroll" style={{maxHeight:320}}><table>
        <thead><tr><th>Trading date</th><th>Close ({current.series === 'STOCKWISE' ? 'PKR' : 'points'})</th><th>Reported volume</th></tr></thead>
        <tbody>{data.observations.map(row => <tr key={row.date}><td>{row.date}</td>
          <td className="numeric">{row.close}</td><td className="numeric">{current.series === 'STOCKWISE' ? row.volume ?? 'Unavailable' : 'Unavailable'}</td></tr>)}</tbody>
      </table></div>
    </> : <p>No approved observations available.</p>}
    <button className="inline-button" onClick={refresh}>Reload archive</button>
  </Panel>;
}
