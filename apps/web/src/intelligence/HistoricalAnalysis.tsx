import { useCallback, useState } from 'react';
import type { HistoricalReport } from '@ifms/contracts';
import { api } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Badge, Notice, Panel } from '../ui';

// Older reports may lack per-split direction counts. Preserve that distinction.
type ReviewedReport = HistoricalReport & {
  baseline?:boolean;
  partitions:Record<'train'|'validation'|'test',{directions?: Record<string,number>}>;
};

export function HistoricalAnalysis() {
  const { session } = useAuth();
  return session.user?.role === 'ADMIN' ? <Report key={session.user.id}/> : null;
}

function Report() {
  const load = useCallback(() => api.get<ReviewedReport[] | null>('intelligence/psx-report?all=1'), []);
  const { data: reports, error } = useResource(load);
  const [symbol, choose] = useState('');
  const data = reports?.find(item => item.symbol === symbol) ?? reports?.[0];
  if (error) return <Notice>Historical analysis unavailable.</Notice>;
  if (!data) return null;
  const volumeOnly = data.version === 'volume-isolation-v1';
  return <Panel title={data.symbol + ' historical activity'} subtitle={'Through ' + data.asOf + ' | ' + data.version}
    action={<Badge>PSX archive</Badge>}>
    <label>Activity instrument <select value={data.symbol} onChange={event => choose(event.target.value)}>
      {reports?.map(item => <option key={item.symbol}>{item.symbol}</option>)}
    </select></label>
    <div className="quote-facts">
      <div><span>Latest observation</span><strong>{data.alert ? 'Anomaly flagged' : 'No anomaly flagged'}</strong></div>
      <div><span>Volume trend</span><strong>{data.trend} ({(100 * data.change).toFixed(1)}%)</strong></div>
      <div><span>Eligible sessions</span><strong>{data.eligible} of {data.observations}</strong></div>
    </div>
    <p>Volume change compares the last {data.window/2} eligible trading sessions with the previous {data.window/2}.
      A change below 15% in either direction is stable.
      {volumeOnly && ' A missing or invalid volume resets the window.'}</p>
    <p>The saved forest reports a flag only. The percentage measures volume change, not an anomaly probability.
      {typeof data.baseline==='boolean' && (data.baseline ? ' The median baseline records an alert.' : ' The median baseline records no alert.')}</p>
    <p>Isolation Forest trained in {data.seconds.toFixed(3)} seconds. Each {data.window}-session window compares
      the latest {volumeOnly ? 'share volume' : 'close and volume'} with prior observations and measures volume change between halves.</p>
    <div className="table-scroll"><table><thead><tr><th>Split</th><th>Observation dates</th><th>Windows</th>
      <th>Model flags</th><th>Flag rate</th><th>Median baseline flags</th><th>Both</th>
      <th>Increasing</th><th>Decreasing</th><th>Stable</th></tr></thead>
      <tbody>{(['train','validation','test'] as const).map(name => {
        const part = data.partitions[name];
        return <tr key={name}><td>{name}</td><td>{part.start} to {part.end}</td><td>{part.size}</td>
          <td>{part.alerts}</td><td>{part.size ? (100*part.alerts/part.size).toFixed(1)+'%' : 'Unavailable'}</td>
          <td>{part.baseline}</td><td>{part.both}</td>
          {['Increasing','Decreasing','Stable'].map(label=><td key={label}>{part.directions ? part.directions[label] ?? 0 : 'Unavailable'}</td>)}</tr>;
      })}</tbody></table></div>
    <p className="muted">{volumeOnly ? 'Reported volume includes corporate action periods. Changes can reflect those events.' : 'Dividend windows excluded.'} No independent anomaly labels are available to measure accuracy.
      Historical activity does not establish market impact or predict future prices.</p>
  </Panel>;
}
