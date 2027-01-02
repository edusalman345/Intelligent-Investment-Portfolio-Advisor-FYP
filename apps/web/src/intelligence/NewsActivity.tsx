import { useCallback, useState } from 'react';
import type { HistoricalReport, NewsActivityResult } from '@ifms/contracts';
import { api } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Badge, Notice, Panel } from '../ui';
import { ResourceState } from '../foundation/Primitives';

export function NewsActivity() {
  const [symbol,select]=useState('All');
  const {session}=useAuth();
  const admin=session.user?.role==='ADMIN';
  const load=useCallback(async()=>{
    const activity=await api.get<NewsActivityResult | null>('intelligence/news-activity');
    const evidence=activity?.evidence;
    const matches:string[]=[];
    if (admin && evidence?.flagged && evidence.symbols.length) {
      // The existing restricted endpoint independently checks account and archive eligibility.
      const reports=await api.get<HistoricalReport[] | null>('intelligence/psx-report?all=1').catch(()=>null);
      for (const report of reports ?? []) {
        if (report.alert && report.asOf===evidence.end && evidence.symbols.includes(report.symbol)) matches.push(report.symbol);
      }
    }
    return activity && {activity,matches};
  },[admin]);
  const {data,loading,error,refresh}=useResource(load);
  if (loading) return <ResourceState kind="loading" message="Checking news coverage"/>;
  if (error) return <ResourceState kind="error" message="News activity unavailable." onRetry={refresh}/>;
  if (!data) return null;
  const {activity,matches}=data;
  const {latest,evidence,sample}=activity;
  const scope=sample?.scopes.find(s=>s.symbol===symbol)??sample?.scopes[0];
  const stats=scope?.evidence;
  const peak=Math.max(1,...(scope?.days.map(d=>d.count)??[]));
  return <Panel title="News activity" subtitle="Distinct stories by publication date in Pakistan"
    action={<Badge>{evidence ? 'Calendar evidence' : stats ? 'Observed sample' : 'Insufficient history'}</Badge>}>
    {sample && scope && <>
      <h3>Activity on observed dates</h3>
      {sample.searchStatus && <p>GNews: {sample.searchStatus}. Search excluded from this sample.</p>}
      <label>News activity scope <select value={scope.symbol} onChange={e=>select(e.target.value)}>
        {sample.scopes.map(s=><option key={s.symbol}>{s.symbol}</option>)}
      </select></label>
      <p>Last 30 days, excluding open dates and the 12-hour delay. Only dates with stories enter the sample.
        Gaps are unknown. Changes may reflect collection or source availability.</p>
      {stats ? <>
        <div className="quote-facts">
          <div><span>Observed count trend</span><strong>{stats.direction}</strong></div>
          <div><span>Change over four observations</span><strong>{(100*stats.change).toFixed(1)}%</strong></div>
          <div><span>Robust score</span><strong>{stats.score.toFixed(2)}</strong></div>
        </div>
        <p>{stats.flagged?'Unusual observed count':'No unusual count flagged'} on {scope.days.at(-1)?.date}.
          Prior seven median {stats.median}, median absolute deviation {stats.mad}. Absolute scores of 3 or more flag.
          Earlier four total {stats.prior}, latest four {stats.recent}. Changes under 15% are stable.</p>
      </> : <Notice>Insufficient history for {scope.symbol}. {scope.days.length} of 8 required observed dates.</Notice>}
      {scope.days.length>0 && <figure aria-label="Observed story counts">
        {scope.days.map(d=><div key={d.date}>{d.date} <meter style={{width:'45%'}} min={0} max={peak} value={d.count} aria-label={d.date}/> {d.count}</div>)}
      </figure>}
      <p className="muted">{sample.version} | Sources in sample: {sample.sources.join(', ')||'None'}.
        Headline counts describe the observed sample only.</p>
      <h3>Complete calendar days for archived sources</h3>
    </>}
    <div className="quote-facts">
      <div><span>With publication times</span><strong>{activity.dated} of {activity.stories}</strong></div>
      <div><span>Dates with stories</span><strong>{activity.observedDays}</strong></div>
      <div><span>Verified complete days</span><strong>{activity.completeDays} of {activity.requiredDays}</strong></div>
    </div>
    {latest && <p>Latest dated coverage on {latest.date} includes {latest.count} {latest.count===1?'story':'stories'}.
      {latest.symbols.length>0 && ' Linked issuers include '+latest.symbols.join(', ')+'.'}</p>}
    {evidence ? <>
      <div className="quote-facts">
        <div><span>{evidence.end}</span><strong>{evidence.flagged ? 'Unusual news activity' : 'No news anomaly flagged'}</strong></div>
        <div><span>Robust score</span><strong>{evidence.score.toFixed(2)}</strong></div>
        <div><span>Weekly activity</span><strong>{evidence.direction}</strong></div>
      </div>
      <p>Daily counts from {evidence.start} through {evidence.end} (PKT) were {evidence.dailyCounts.join(', ')}.
        The latest day is compared with the prior 14-day median of {evidence.priorMedian}.
        An absolute robust score of 3 or more flags unusual coverage.</p>
      <p>The latest seven days had {evidence.recentWeek} stories versus {evidence.previousWeek} in the previous seven.
        Changes under 15% are stable. With no earlier stories, any new activity counts as increasing.</p>
      {matches.length>0 && <Notice>The unusual news day included {matches.join(', ')}. A market flag for the same
        issuer and session date does not show which came first or establish a causal link.</Notice>}
    </> : <Notice>Full-calendar comparisons require {activity.requiredDays} consecutive complete days across all sources
      and earlier publication activity. Missing days are unknown. A successful collection alone cannot verify full coverage.</Notice>}
    <p className="muted">Counts include verified GOV.UK first-publication metadata when available. Only publication timestamps qualify. Approval dates, source updates and collection times
      cannot establish the timing of market responses.</p>
  </Panel>;
}
