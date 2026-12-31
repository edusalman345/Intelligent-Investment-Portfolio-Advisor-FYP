import { useCallback, useEffect, useRef } from 'react';
import { Link, useNavigationType } from 'react-router-dom';
import { ConfidenceIndicator, PageLayout, PreviewIndicator, StatusIndicator } from '../foundation/Primitives';
import { money } from '../format';
import { Badge, Notice, Panel } from '../ui';
import {
  eventDetailsPath, eventFeedLabel, eventStatusLabels, formatEventTime,
  type DetectedEvent, type EventDataset, type EventEntity, type EventEvidenceRef,
} from './model';
import type { HistoricalReport } from '@ifms/contracts';
import { useAuth } from '../auth';
import { useResource } from '../hooks';
import { api } from '../api';
import './event-detail.css';

function MarketContext({event}:{event:DetectedEvent}) {
  const {session}=useAuth();
  const admin=session.user?.role==='ADMIN';
  const load=useCallback(async()=>admin ? api.get<HistoricalReport[]|null>('intelligence/psx-report?all=1') : null,[admin]);
  const {data,error,loading,refresh}=useResource(load);
  if(!admin) return null;
  if(error) return <Notice>Historical context unavailable. <button onClick={refresh}>Retry</button></Notice>;
  if(loading || !data) return null;
  const reports=data.filter(r=>event.assetIds.includes(r.symbol));
  return <Panel title="Historical market context" subtitle="Restricted session evidence">
    {reports.map(r=><p key={r.symbol}>{r.symbol} through {r.asOf} | Volume trend {r.trend} ({(100*r.change).toFixed(1)}%) |
      {r.alert?' Unusual activity':' No anomaly flagged'}</p>)}
    <p>Reference dates alone cannot establish a matching session. Historical activity adds no points without
      verified timing and does not establish a market reaction.</p>
    <Link className="text-link" to="/intelligence/anomalies">Review historical evidence</Link>
  </Panel>;
}

const detailSections = [
  { id: 'classification', title: 'Classification' },
  { id: 'supporting-evidence', title: 'Supporting evidence' },
  { id: 'identified-entities', title: 'Identified entities' },
  { id: 'event-significance', title: 'Event significance' },
  { id: 'related-events', title: 'Related events timeline' },
];
const scoreFormat = new Intl.NumberFormat('en-PK', { style: 'percent', maximumFractionDigits: 1 });
const valueFormat = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const entityStatusLabels: Record<EventEntity['status'], string> = {
  resolved: 'Resolved', ambiguous: 'Ambiguous', unresolved: 'Unresolved',
};

function EventTime({ value }: { value: string | null }) {
  const label = formatEventTime(value);
  return value && Number.isFinite(Date.parse(value)) ? <time dateTime={value}>{label}</time> : <>{label}</>;
}

function EventStatus({ status }: { status: DetectedEvent['status'] }) {
  if (status === 'failed') return <StatusIndicator status="failed"/>;
  return <Badge tone={status === 'identified' ? 'green' : 'warning'}>{eventStatusLabels[status]}</Badge>;
}

export function EventEvidenceItems({ dataset, evidence, compact = false }: {
  dataset: EventDataset;
  evidence: readonly EventEvidenceRef[];
  compact?: boolean;
}) {
  if (!evidence.length) return <p className="muted">No supporting evidence is available.</p>;
  return <ul className={compact ? 'event-detail-evidence-compact' : 'foundation-evidence'}>
    {evidence.map(ref => <li key={`${ref.kind}:${ref.id}`}>
      <EvidenceItem dataset={dataset} reference={ref} compact={compact}/>
    </li>)}
  </ul>;
}

function EvidenceItem({ dataset, reference, compact }: {
  dataset: EventDataset;
  reference: EventEvidenceRef;
  compact: boolean;
}) {
  if (reference.kind === 'article') {
    const article = dataset.articles.find(item => item.id === reference.id);
    if (!article) return <span className="muted">Article record unavailable</span>;
    return <>
      <Link className="text-link" to={article.href}>{article.title}</Link>
      {!compact && <>
        <p>{article.source} &middot; Published <EventTime value={article.publishedAt}/></p>
        {article.canonicalId !== article.id && <p>Repeated coverage grouped in Financial News</p>}
        {reference.excerpt && <blockquote className="event-detail-excerpt">{reference.excerpt}</blockquote>}
        {reference.trigger && <p>Trigger in {reference.trigger.field} &middot; characters {reference.trigger.start + 1}&ndash;{reference.trigger.end}</p>}
      </>}
    </>;
  }
  if (reference.kind === 'signal') {
    const signal = dataset.signals.find(item => item.id === reference.id);
    if (!signal) return <span className="muted">Intelligence signal unavailable</span>;
    return <>
      <Link className="text-link" to={signal.href}>{signal.title}</Link>
      {!compact && <p>ML Intelligence &middot; Observed <EventTime value={signal.observedAt}/></p>}
    </>;
  }
  const observation = dataset.observations.find(item => item.id === reference.id);
  if (!observation) return <span className="muted">Market observation unavailable</span>;
  const asset = dataset.assets.find(item => item.id === observation.assetId);
  return <>
    <Link className="text-link" to={observation.href}>{observation.title}</Link>
    {!compact && <>
      <p>{observation.source} &middot; Observed <EventTime value={observation.observedAt}/></p>
      {asset && observation.value !== null && <p>{asset.symbol} &middot; {observation.unit === 'PKR'
        ? money(String(observation.value), 'PKR')
        : `${valueFormat.format(observation.value)} ${observation.unit}`}</p>}
    </>}
  </>;
}

function ClassificationSection({ event }: { event: DetectedEvent }) {
  return <Panel title="Classification" action={<EventStatus status={event.status}/>}>
    <div className="event-detail-content">
      <dl className="event-detail-facts">
        <div><dt>Occurred</dt><dd><EventTime value={event.occurredAt}/></dd></div>
        <div><dt>Detected</dt><dd><EventTime value={event.detectedAt}/></dd></div>
        <div><dt>Detection confidence</dt><dd><ConfidenceIndicator confidence={event.confidence}/></dd></div>
      </dl>
      {event.referenceDate && <p>Document date {event.referenceDate}. Occurrence time unverified.</p>}
      {event.statusNote && <Notice tone={event.status === 'failed' ? 'error' : 'info'}>{event.statusNote}</Notice>}
      {event.classifications.length
        ? <ul className="event-detail-cards">
          {event.classifications.map(classification => <li key={classification.label}>
            <div className="event-detail-item-heading">
              <strong>{classification.label}</strong>
              <ConfidenceIndicator confidence={classification.confidence}/>
            </div>
            <p>{classification.method} &middot; {classification.version}</p>
          </li>)}
        </ul>
        : <p><Badge tone="warning">Unclassified</Badge> The available evidence does not establish an event type.</p>}
    </div>
  </Panel>;
}

function EntitiesSection({ event, dataset }: { event: DetectedEvent; dataset: EventDataset }) {
  const assets = dataset.assets.filter(asset => event.assetIds.includes(asset.id));
  const entities = dataset.entities.filter(entity => event.entityIds.includes(entity.id));
  return <Panel title="Identified entities">
    <div className="event-detail-content">
      <h3>Related PSX assets</h3>
      {assets.length
        ? <ul className="event-detail-assets">
          {assets.map(asset => <li key={asset.id}><Badge>{asset.symbol}</Badge> <span>{asset.name}</span></li>)}
        </ul>
        : <p className="muted">No PSX assets have been linked to this event.</p>}
      {entities.length
        ? <ul className="event-detail-cards">
          {entities.map(entity => {
            const mappedAsset = dataset.assets.find(asset => asset.id === entity.assetId);
            const candidates = dataset.assets.filter(asset => entity.candidateAssetIds.includes(asset.id));
            return <li key={entity.id}>
              <div className="event-detail-item-heading">
                <strong>{entity.name}</strong>
                <Badge tone={entity.status === 'resolved' ? 'green' : 'warning'}>{entityStatusLabels[entity.status]}</Badge>
              </div>
              <p>{entity.kind}{mappedAsset && <> &middot; PSX:{mappedAsset.symbol}</>}</p>
              {candidates.length > 0 && <p>Possible PSX matches &middot; {candidates.map(asset => asset.symbol).join(', ')}</p>}
              {entity.note && <p>{entity.note}</p>}
            </li>;
          })}
        </ul>
        : <p className="muted">No identified entities are available.</p>}
    </div>
  </Panel>;
}

function SignificanceSection({ significance, dataset, preview }: {
  significance: DetectedEvent['significance'];
  dataset: EventDataset;
  preview: boolean;
}) {
  return <Panel title="Event significance" subtitle={preview ? 'Simulated assessment of general significance' : 'General significance assessment'}>
    <div className="event-detail-content">
      <dl className="event-detail-facts">
        <div><dt>Assessment</dt><dd>{significance.level ?? 'Unavailable'}</dd></div>
        <div><dt>{preview ? 'Simulated score' : 'Score'}</dt><dd>{significance.score === null ? 'Unavailable' : scoreFormat.format(significance.score)}</dd></div>
        <div><dt>Assessment confidence</dt><dd><ConfidenceIndicator confidence={significance.confidence}/></dd></div>
        <div><dt>Rubric version</dt><dd>{significance.version}</dd></div>
        <div><dt>Assessed</dt><dd><EventTime value={significance.assessedAt}/></dd></div>
      </dl>
      {significance.note && <Notice tone="info">{significance.note}</Notice>}
      <h3>Contributing factors</h3>
      <ul className="event-detail-cards">
        {significance.factors.map(factor => <li key={factor.name}>
          <strong>{factor.name}</strong>
          <p>{factor.assessment ?? <Badge tone="warning">Evidence unavailable</Badge>}</p>
          {factor.evidence.length > 0 && <EventEvidenceItems dataset={dataset} evidence={factor.evidence} compact/>}
        </li>)}
      </ul>
    </div>
  </Panel>;
}

function RelatedEventsSection({ event, dataset }: { event: DetectedEvent; dataset: EventDataset }) {
  const developments = dataset.relations.flatMap(relation => {
    if (relation.fromEventId !== event.id && relation.toEventId !== event.id) return [];
    const id = relation.fromEventId === event.id ? relation.toEventId : relation.fromEventId;
    const related = dataset.events.find(item => item.id === id);
    return related ? [{ related, relation }] : [];
  }).sort((left, right) => {
    const leftTime = left.related.occurredAt ?? left.related.detectedAt;
    const rightTime = right.related.occurredAt ?? right.related.detectedAt;
    return Date.parse(leftTime) - Date.parse(rightTime);
  });
  return <Panel title="Related events timeline" subtitle="Developments ordered by occurrence or detection time (PKT)">
    <div className="event-detail-content">
      {developments.length ? <ol className="event-detail-timeline">
        {developments.map(({ related, relation }) => <li key={related.id}>
          <p className="event-detail-timeline-time">{related.occurredAt ? 'Occurred' : 'Detected'} &middot;
            {' '}<EventTime value={related.occurredAt ?? related.detectedAt}/></p>
          <Link className="text-link" to={eventDetailsPath(related.id)}>{related.title}</Link>
          <div className="event-detail-item-heading">
            <Badge>{relation.type}</Badge><ConfidenceIndicator confidence={relation.confidence}/>
          </div>
          <p>{relation.note}</p>
          <EventEvidenceItems dataset={dataset} evidence={relation.evidence} compact/>
        </li>)}
      </ol> : <p className="muted">No related developments are recorded for this event.</p>}
    </div>
  </Panel>;
}

export function EventDetail({ dataset, event, preview }: {
  dataset: EventDataset;
  event: DetectedEvent;
  preview: boolean;
}) {
  const eventPage = useRef<HTMLDivElement>(null);
  const previousEventId = useRef(event.id);
  const navigationType = useNavigationType();

  useEffect(() => {
    const changedEvent = previousEventId.current !== event.id;
    previousEventId.current = event.id;
    if (!changedEvent || navigationType === 'POP') return;
    const heading = eventPage.current?.querySelector('h1');
    if (!heading) return;
    heading.tabIndex = -1;
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.focus({ preventScroll: true });
  }, [event.id, navigationType]);

  return <div ref={eventPage}><PageLayout eyebrow="EVENT DETECTION" title={event.title} description={event.summary} action={preview ? <PreviewIndicator/> : <Badge>{eventFeedLabel(dataset)}</Badge>}>
    <div className="event-detail">
      <nav className="event-detail-nav" aria-label="Event detail sections">
        <Link className="text-link" to="/events/feed">Back to events feed</Link>
        {import.meta.env.DEV && preview && <Link className="text-link" to={`/relevance?${new URLSearchParams({ event: event.id })}`}>Explore impact relevance</Link>}
        {detailSections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
      </nav>
      <div id="classification" tabIndex={-1}><ClassificationSection event={event}/></div>
      <div id="supporting-evidence" tabIndex={-1}>
        <Panel title="Supporting evidence">
          <div className="event-detail-content"><EventEvidenceItems dataset={dataset} evidence={event.evidence}/></div>
        </Panel>
      </div>
      <div id="identified-entities" tabIndex={-1}><EntitiesSection event={event} dataset={dataset}/></div>
      <div id="event-significance" tabIndex={-1}><SignificanceSection significance={event.significance} dataset={dataset} preview={preview}/></div>
      {dataset.synthetic===false && event.assetIds.length>0 && <MarketContext event={event}/>}
      <div id="related-events" tabIndex={-1}><RelatedEventsSection event={event} dataset={dataset}/></div>
    </div>
  </PageLayout></div>;
}
