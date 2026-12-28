import { useCallback, useState } from 'react';
import type { PsxArchive } from '@ifms/contracts';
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
  const load = useCallback(async () => ({ requested:asset, archive:await api.get<PsxArchive | null>('market/psx-history' +
    (asset ? '?asset=' + encodeURIComponent(asset) : '')) }), [asset]);
  const { data: result, error, loading, refresh } = useResource(load);
  if (error) return <Notice>PSX archive unavailable. <button className="inline-button" onClick={refresh}>Retry</button></Notice>;
  const data = result?.requested === asset ? result.archive : null;
  if (loading || !data) return null;
  const current = asset ? data.instruments.find(row => row.id === asset) : data.instruments[0];
  const latest = data.observations[0];
  return <Panel title="PSX historical data" subtitle="Historical observations only. Excluded from live quotes and portfolio valuation."
    action={current && <Badge>{current.synthetic ? 'Synthetic archive' : 'PSX archive'}</Badge>}>
    <Field label="Historical instrument"><select value={current?.id ?? ''} onChange={event => choose(event.target.value)}>
      {!current && <option value="">Select an available instrument</option>}
      {data.instruments.map(row => <option key={row.id} value={row.id}>{row.symbol}</option>)}
    </select></Field>
    {current && latest ? <>
      <p>Latest available trading date <strong>{latest.date}</strong></p>
      <div className="table-scroll" style={{maxHeight:320}}><table>
        <thead><tr><th>Trading date</th><th>Close ({current.series === 'STOCKWISE' ? 'PKR' : 'points'})</th><th>Reported volume</th></tr></thead>
        <tbody>{data.observations.map(row => <tr key={row.date}><td>{row.date}</td>
          <td className="numeric">{row.close}</td><td className="numeric">{row.volume ?? 'Unavailable'}</td></tr>)}</tbody>
      </table></div>
    </> : <p>No approved observations available.</p>}
    <button className="inline-button" onClick={refresh}>Reload archive</button>
  </Panel>;
}
