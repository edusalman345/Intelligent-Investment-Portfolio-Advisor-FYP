import type { EventDataset } from '../events/model';
import { eventStatusLabels, formatEventTime } from '../events/model';
import { EventEvidenceItems } from '../events/EventDetail';
import { ConfidenceIndicator } from '../foundation/Primitives';
import { formatRelevancePercent } from '../relevance/model';
import { Badge, Panel, TextLink } from '../ui';
import type { AlertPriority, AlertReference, AlertStatus, PreviewAlert } from './model';

export const statusLabels: Record<AlertStatus, string> = { unread: 'Unread', read: 'Read', dismissed: 'Dismissed' };
export const alertDetailPath = (id: string) => '/alerts/detail/' + encodeURIComponent(id);

export function AlertTime({ time }: { time: string | null }) {
  return time ? <time dateTime={time}>{formatEventTime(time)}</time> : <>—</>;
}

export function AlertPriorityBadge({ priority }: { priority: AlertPriority }) {
  return <Badge tone={priority === 'High' || priority === 'Unavailable' ? 'warning' : 'neutral'}>
    {priority === 'Unavailable' ? 'Priority unavailable' : priority + ' priority'}
  </Badge>;
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  return <Badge tone={status === 'unread' ? 'green' : 'neutral'}>{statusLabels[status]}</Badge>;
}

export function AlertReferences({ references }: { references: readonly AlertReference[] }) {
  if (!references.length) return null;
  return <ul className="alerts-references">
    {references.map(reference => <li key={reference.module + ':' + reference.id}>
      <TextLink to={reference.href}>{reference.module} · {reference.label}</TextLink>
    </li>)}
  </ul>;
}

function Findings({ title, items, empty }: { title: string; items: readonly string[]; empty: string }) {
  return <Panel title={title}>
    {items.length ? <ul className="alerts-findings">{items.map(item => <li key={item}>{item}</li>)}</ul>
      : <p className="alerts-body">{empty}</p>}
  </Panel>;
}

export function AlertDetails({ alert, evidence, changeStatus }: {
  alert: PreviewAlert;
  evidence: EventDataset;
  changeStatus: (status: 'read' | 'dismissed') => void;
}) {
  const { event, target, portfolioRelevance } = alert;
  return <>
    <Panel title={alert.title} subtitle={alert.category}>
      <div className="alerts-body">
        <div className="alerts-inline">
          <AlertPriorityBadge priority={alert.priority}/><AlertStatusBadge status={alert.status}/>
          <Badge tone={alert.evidenceStatus === 'Available' ? 'neutral' : 'warning'}>{alert.evidenceStatus} evidence</Badge>
        </div>
        <dl className="alerts-facts">
          <div><dt>Alert generated</dt><dd><AlertTime time={alert.generatedAt}/></dd></div>
          <div><dt>Affected PSX assets</dt><dd>{alert.assetIds.join(', ') || 'Unavailable'}</dd></div>
          <div><dt className="alerts-target-kind">{target.kind}</dt><dd>{target.name}{target.availability !== 'available' && <span> · {target.availability}</span>}</dd></div>
          <div><dt>Event significance</dt><dd>{event.significance.level ?? 'Unavailable'}</dd></div>
          <div><dt>Portfolio relevance</dt><dd>{formatRelevancePercent(portfolioRelevance?.score ?? null)}</dd></div>
          <div><dt>Event detected</dt><dd><AlertTime time={event.detectedAt}/></dd></div>
          <div><dt>Event status</dt><dd>{eventStatusLabels[event.status]}</dd></div>
        </dl>
        <div><h3>Why this alert appeared</h3><p>{alert.priorityRationale}</p></div>
        {portfolioRelevance && <div><ConfidenceIndicator confidence={portfolioRelevance.confidence}/></div>}
        {event.statusNote && <p className="alerts-meta">{event.statusNote}</p>}
        <div className="alerts-inline" aria-label="Alert actions">
          {alert.status === 'unread' && <button type="button" className="button button-primary" onClick={() => changeStatus('read')}>Mark as read</button>}
          {alert.status !== 'dismissed' && <button type="button" className="button button-secondary" onClick={() => changeStatus('dismissed')}>Dismiss alert</button>}
          <TextLink to="/alerts/history">View alert history</TextLink>
        </div>
      </div>
    </Panel>
    <div className="alerts-detail-grid">
      <Findings title="Source observations" items={alert.observations} empty="A usable observation is unavailable."/>
      <Findings title="Simulated analysis" items={alert.analysis} empty="A compatible assessment is unavailable."/>
    </div>
    <Findings title="Uncertainty and limitations" items={alert.limitations} empty="No additional limitations are recorded for this example."/>
    <Panel title="Supporting evidence" subtitle="Follow the referenced records in their original modules.">
      <div className="alerts-body">
        <AlertReferences references={alert.references}/>
        <EventEvidenceItems dataset={evidence} evidence={event.evidence}/>
      </div>
    </Panel>
  </>;
}
