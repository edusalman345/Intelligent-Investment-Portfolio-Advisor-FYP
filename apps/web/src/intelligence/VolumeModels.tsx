import { useCallback,useState } from 'react';
import type { VolumeReview } from '@ifms/contracts';
import { api,errorMessage } from '../api';
import { useResource } from '../hooks';
import { Badge,Notice,Panel } from '../ui';

const root='intelligence/volume-models';
export function VolumeModels({mode}:{mode:'train'|'evaluate'|'active'}) {
  const load=useCallback(()=>api.get<VolumeReview|null>(root),[]);
  const {data,loading,error,refresh}=useResource(load);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [selected,select]=useState('');
  async function change(id?:string|null){
    setBusy(true);setMessage('');
    try{
      if(id===undefined){
        const run=await api.post<{id:string}>(root,{});
        select(run.id);setMessage('Training completed. Review the holdout before activation.');
      }else{
        await api.post(root+'/activate',{id});
        setMessage(id ? 'Selected volume model active.' : 'Restored forest-only analysis.');
      }
      refresh();
    }catch(e){setMessage(errorMessage(e));}finally{setBusy(false);}
  }
  if(error) return <Notice>{error} <button onClick={refresh}>Retry</button></Notice>;
  if(!data) return null;
  const run=mode==='active' ? data.runs.find(r=>r.id===data.activeId) :
    data.runs.find(r=>r.id===selected)??data.runs[0];
  if(mode==='active'&&!run) return null;
  const disabled=busy||loading;
  return <Panel title="Historical volume model" subtitle="Reviewed PSX equities | 2026 trading sessions | volume-tail-v1">
    <p>Fit the median and robust spread of log share volume on the first 60% of sessions.
      The next 20% validate the fit and the last 20% are held out. Missing volumes are excluded.
      Flags start at three absolute standardised deviations. The comparison uses the training mean and standard deviation.</p>
    {mode==='train' && <button className="button button-primary" disabled={disabled} onClick={()=>void change()}>Train historical volume model</button>}
    {message && <p role="status">{message}</p>}
    {!run ? <p>No local volume model fitted for this archive.</p> : <>
      {mode!=='active' && <label>Historical run <select value={run.id} onChange={e=>select(e.target.value)}>
        {data.runs.map(r=><option key={r.id} value={r.id}>{r.createdAt} | {r.id.slice(0,8)}</option>)}
      </select></label>}
      <p>{run.dataset} | {run.version} | <Badge>{run.id===data.activeId?'Active':'Inactive'}</Badge></p>
      <div className="table-scroll"><table><thead><tr>
        <th>Equity</th><th>Latest session</th><th>Robust score</th><th>Flag</th><th>Fit time</th>
      </tr></thead><tbody>{run.fits.map(f=><tr key={f.symbol}><td>{f.symbol}</td><td>{f.latest.day}</td>
        <td>{f.latest.score.toFixed(2)}</td><td>{f.latest.flag?'Yes':'No'}</td><td>{(f.seconds*1000).toFixed(3)} ms</td></tr>)}</tbody></table></div>
      {mode!=='active' && <div className="table-scroll"><table><thead><tr><th>Equity</th><th>Split</th><th>Dates</th>
        <th>Sessions</th><th>Robust flags</th><th>Baseline flags</th></tr></thead>
        <tbody>{run.fits.flatMap(f=>f.splits.map(s=><tr key={f.symbol+s.name}><td>{f.symbol}</td><td>{s.name}</td>
          <td>{s.start} to {s.end}</td><td>{s.size}</td><td>{s.alerts}</td><td>{s.baseline}</td></tr>))}</tbody></table></div>}
      <p>Descriptive outliers only. No independent anomaly labels or measured accuracy.</p>
      {mode==='evaluate' && (run.id===data.activeId ?
        <button disabled={disabled} className="button button-secondary" onClick={()=>void change(null)}>Restore forest only</button> :
        <button disabled={disabled} className="button button-primary" onClick={()=>void change(run.id)}>Activate volume model</button>)}
    </>}
  </Panel>;
}
