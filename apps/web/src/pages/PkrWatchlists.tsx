import { useDelayedWindow } from './useDelayedWindow';
import { useCallback, useState } from 'react';
import { watchSymbols, type FreeMarket, type PakistanAccess, type PkrWatchlist } from '@ifms/contracts';
import { api, errorMessage } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Field, Notice, Panel } from '../ui';

const root = 'pkr/watchlists';
const pkt = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'});

export function PkrWatchlists() {
  const {session} = useAuth();
  return session.user ? <Lists key={session.user.id} admin={session.user.role === 'ADMIN'}/> : null;
}

function Lists({admin}:{admin:boolean}) {
  const load = useCallback(()=>api.get<PkrWatchlist[]>(root),[]);
  const {data,error,refresh,loading} = useResource(load);
  const [selected,select] = useState('');
  const [name,setName] = useState('');
  const [pending,setPending] = useState(false);
  const [failure,setFailure] = useState('');
  const list = data?.find(item=>item.id===selected) ?? data?.[0];
  const options = watchSymbols.filter(code=>!list?.symbols.includes(code));

  async function change(operation:Promise<PkrWatchlist>,creating=false) {
    setFailure('');
    setPending(true);
    try {
      const saved = await operation;
      if (creating) setName('');
      select(saved.id);
      refresh();
    } catch (err) { setFailure(errorMessage(err)); }
    finally { setPending(false); }
  }

  return <Panel title="PSX watchlists" subtitle="Follow equities in PKR and indices in points. Watchlists do not create trades.">
    {(error || failure) && <Notice>{error || failure} <button className="inline-button" onClick={refresh}>Reload</button></Notice>}
    <form className="form-grid" onSubmit={event=>{
      event.preventDefault();
      void change(api.post(root,{name:name.trim()}),true);
    }}>
      <Field label="PSX list name"><input value={name} required maxLength={120} onChange={e=>setName(e.target.value)}/></Field>
      <button className="button button-secondary" disabled={pending || !name.trim() || loading}>Create PSX list</button>
    </form>
    {list && <>
      <Field label="Selected PSX list"><select value={list.id} disabled={pending || loading} onChange={e=>{select(e.target.value); setFailure('');}}>
        {data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      {options.length > 0 && <form className="form-grid" onSubmit={event=>{
        event.preventDefault();
        const symbol = new FormData(event.currentTarget).get('symbol');
        void change(api.post(root+'/'+list.id+'/items',{symbol}));
      }}>
        <Field label="PSX instrument"><select name="symbol" key={list.id}>{options.map(code=><option key={code}>{code}</option>)}</select></Field>
        <button className="button button-secondary" disabled={pending || loading}>Add to PSX list</button>
      </form>}
      {list.symbols.length ? <Watched list={list} admin={admin} disabled={pending || loading}
        remove={symbol=>void change(api.delete(root+'/'+list.id+'/items/'+symbol))}/> : <p>No PSX instruments saved yet.</p>}
    </>}
  </Panel>;
}

function Watched({list,admin,remove,disabled}:{list:PkrWatchlist;admin:boolean;remove:(code:string)=>void;disabled:boolean}) {
  const quotes = useCallback(async ()=>{
    if (!admin) return null;
    const access = await api.get<PakistanAccess|null>('market/pakistan');
    if (!access?.market || !access.marketUntil) return null;
    const market = await api.get<FreeMarket|null>('market/pakistan/market');
    return market ? {market,until:Date.parse(access.marketUntil)} : null;
  },[admin]);
  const {data,error,loading,refresh} = useResource(quotes);
  const visible = useDelayedWindow(data?.market,refresh,data?.until ?? 0);
  const market = data && !error && !loading && visible ? data.market : null;
  return <>
    {admin && <button className="inline-button" disabled={loading} onClick={refresh}>Refresh PSX quotes</button>}
    {error && <Notice>Quotes unavailable. Saved instruments remain accessible.</Notice>}
    <div className="table-scroll"><table><thead><tr><th>Symbol</th><th>Delayed value</th><th>As of (PKT)</th><th>Action</th></tr></thead>
      <tbody>{list.symbols.map(code=>{
        const quote = market?.rows.find(row=>row.symbol===code);
        return <tr key={code}><td>{code}</td><td>{quote ? quote.value+' '+quote.unit+' ('+(quote.freshness ?? 'delayed')+')' : 'Unavailable'}</td>
          <td>{quote ? pkt.format(new Date(quote.asOf)) : 'Unavailable'}</td>
          <td><button className="inline-button" disabled={disabled} aria-label={'Remove '+code+' from PSX list'} onClick={()=>remove(code)}>Remove</button></td></tr>;
      })}</tbody></table></div>
    {market && <a className="text-link" href="https://psxlens.com/license" target="_blank" rel="noopener noreferrer">Data by PSX Lens (psxlens.com)</a>}
  </>;
}
