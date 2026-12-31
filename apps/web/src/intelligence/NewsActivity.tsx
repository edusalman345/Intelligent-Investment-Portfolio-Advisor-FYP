import { useCallback } from 'react';
import type { HistoricalReport, NewsActivityResult } from '@ifms/contracts';
import { api } from '../api';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { Badge, Notice, Panel } from '../ui';
import { ResourceState } from '../foundation/Primitives';

export function NewsActivity() {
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
  const {latest,evidence}=activity;
  return <Panel title="News activity" subtitle="Distinct stories by publication date in Pakistan"
    action={<Badge>{evidence ? 'Observed activity' : 'Insufficient history'}</Badge>}>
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
    </> : <Notice>News anomalies and trends require {activity.requiredDays} consecutive complete days across all sources
      and earlier publication activity. Missing days are unknown. A successful collection alone cannot verify full coverage.</Notice>}
    <p className="muted">Counts include verified GOV.UK first-publication metadata when available. Only publication timestamps qualify. Approval dates, source updates and collection times
      cannot establish the timing of market responses.</p>
  </Panel>;
}
