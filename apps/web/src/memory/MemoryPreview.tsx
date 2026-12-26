import { useCallback, useState, type FormEvent } from 'react';
import { NavLink, useMatch, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { EventEvidenceItems } from '../events/EventDetail';
import { eventDetailsPath, eventStatusLabels, formatEventTime } from '../events/model';
import { PageLayout, PreviewIndicator, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { Badge, Field, Panel, TextLink } from '../ui';
import {
  createMonitor, emergingThemes, eventMonitorStatusLabels, eventPreferenceLabels, loadMemory, monitorableEvents, monitorLimits, monitorTimeline,
  type MemoryDataset, type Monitor, type MonitorDraft, type TimelineEntry,
} from './model';
import './memory.css';

const sections = [
  { id: '', label: 'Saved events', title: 'Saved Events', description: 'Save a future development or follow up on an event from the sample feed.' },
  { id: 'companies', label: 'Companies', title: 'Company Monitoring', description: 'Follow sample PSX companies and inspect matched developments.' },
  { id: 'topics', label: 'Topics', title: 'Topic Monitoring', description: 'Define a keyword or phrase and inspect evidence from matching developments.' },
  { id: 'timeline', label: 'Timeline', title: 'Event Timeline', description: 'Review matched developments in chronological order for a saved item.' },
  { id: 'themes', label: 'Emerging themes', title: 'Emerging Themes', description: 'Explore related market and news observations across your saved interests.' },
] as const;

type DraftKind = MonitorDraft['kind'];
type EventDraft = Extract<MonitorDraft, { kind: 'event' }>;
const initialEvent: EventDraft = {
  kind: 'event', name: '', eventId: '', targetDate: '', notes: '', status: 'scheduled', preference: 'developments',
};

function MonitorForm({ kind, data, save }: {
  kind: DraftKind;
  data: MemoryDataset;
  save: (draft: MonitorDraft) => string | null;
}) {
  const [event, setEvent] = useState<EventDraft>(initialEvent);
  const [assetId, setAssetId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const action = kind === 'event' ? 'Save event' : kind === 'company' ? 'Follow company' : 'Follow topic';

  function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const draft: MonitorDraft = kind === 'event' ? { ...event, notes }
      : kind === 'company' ? { kind, assetId, notes } : { kind, keyword, notes };
    const issue = save(draft);
    setError(issue);
    setFeedback(issue ? '' : kind === 'event' ? 'Event saved.' : kind === 'company' ? 'Company followed.' : 'Topic followed.');
    if (issue) return;
    setEvent(initialEvent);
    setAssetId('');
    setKeyword('');
    setNotes('');
  }

  return <Panel title={kind === 'event' ? 'Add a future event' : action}>
    <form className="memory-body" onSubmit={submit}>
      <div className="memory-fields">
        {kind === 'event' && <>
          <Field label="Event to save">
            <select value={event.eventId} onChange={change => setEvent({ ...event, eventId: change.target.value })}>
              <option value="">Enter a new event</option>
              {monitorableEvents(data).map(item =>
                <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
          <Field label="Event name">
            <input value={event.name} maxLength={monitorLimits.name} required={!event.eventId}
              onChange={change => setEvent({ ...event, name: change.target.value })}/>
          </Field>
          <Field label="Target date" hint="Leave blank if the date is unknown.">
            <input type="date" value={event.targetDate}
              onChange={change => setEvent({ ...event, targetDate: change.target.value })}/>
          </Field>
          <Field label="Status">
            <select value={event.status} onChange={change => setEvent({ ...event, status: change.target.value as EventDraft['status'] })}>
              {Object.entries(eventMonitorStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Monitoring preference">
            <select value={event.preference} onChange={change => setEvent({ ...event, preference: change.target.value as EventDraft['preference'] })}>
              {Object.entries(eventPreferenceLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </Field>
        </>}
        {kind === 'company' && <Field label="Company to monitor">
          <select value={assetId} required onChange={change => setAssetId(change.target.value)}>
            <option value="">Select a company</option>
            {data.evidence.assets.map(asset => <option value={asset.id} key={asset.id}>{asset.symbol} · {asset.name}</option>)}
          </select>
        </Field>}
        {kind === 'topic' && <Field label="Topic keyword" hint="Use a specific word or phrase, such as import costs.">
          <input value={keyword} maxLength={monitorLimits.keyword} required onChange={change => setKeyword(change.target.value)}/>
        </Field>}
      </div>
      <Field label="Notes"><textarea value={notes} maxLength={monitorLimits.notes} rows={2} onChange={change => setNotes(change.target.value)}/></Field>
      {error && <p role="alert" className="memory-error">{error}</p>}
      {feedback && <p role="status">{feedback}</p>}
      <div><button className="button button-primary" type="submit">{action}</button></div>
    </form>
  </Panel>;
}

function Timeline({ entries, data }: { entries: readonly TimelineEntry[]; data: MemoryDataset }) {
  if (!entries.length) return <ResourceState kind="empty" message="No matching developments in the sample evidence."/>;
  return <ol className="memory-timeline">
    {entries.map(entry => <li key={entry.event.id}>
      <p className="memory-meta">{entry.basis} <time dateTime={entry.happenedAt}>{formatEventTime(entry.happenedAt)}</time></p>
      <h3>{entry.event.title}</h3>
      {entry.event.status !== 'identified' && <div><Badge tone="warning">{eventStatusLabels[entry.event.status]}</Badge></div>}
      <p>{entry.relationship}</p>
      <p className="memory-meta">{entry.evidence.length} evidence {entry.evidence.length === 1 ? 'reference' : 'references'}
        {entry.duplicateCoverage > 0 && <> · {entry.duplicateCoverage} duplicate {entry.duplicateCoverage === 1 ? 'report' : 'reports'} grouped</>}</p>
      <div className="memory-actions">
        <TextLink to={eventDetailsPath(entry.event.id)}>Open M6 event</TextLink>
        {entry.relevanceHref && <TextLink to={entry.relevanceHref}>Open M7 relevance</TextLink>}
      </div>
      <EventEvidenceItems dataset={data.evidence} evidence={entry.evidence}/>
    </li>)}
  </ol>;
}

function MonitorList({ monitors, data, ownerId, kind, remove }: {
  monitors: readonly Monitor[];
  data: MemoryDataset;
  ownerId: string;
  kind: DraftKind;
  remove: (id: string) => void;
}) {
  const title = kind === 'event' ? 'Your saved events' : kind === 'company' ? 'Companies you follow' : 'Topics you follow';
  return <Panel title={title}>
    <div className="memory-body">
      {!monitors.length && <ResourceState kind="empty" message="Add an item to start monitoring sample developments."/>}
      {monitors.map(monitor => <article className="memory-card" key={monitor.id}>
        <div className="memory-card-header">
          <div>
            <h3>{monitor.kind === 'company' ? monitor.assetId + ' · ' : ''}{monitor.name}</h3>
            {monitor.kind === 'event' && <p className="memory-meta">
              {monitor.targetDate ? <time dateTime={monitor.targetDate}>{monitor.targetDate}</time> : 'Date unknown'} · {eventPreferenceLabels[monitor.preference]}
            </p>}
            <p className="memory-meta">Added <time dateTime={monitor.createdAt}>{formatEventTime(monitor.createdAt)}</time></p>
            {monitor.kind === 'topic' && <p className="memory-meta">Keyword: {monitor.keyword}</p>}
          </div>
          <Badge>{monitor.kind === 'event' ? eventMonitorStatusLabels[monitor.status] : 'Active'}</Badge>
        </div>
        {monitor.notes && <p className="memory-notes">{monitor.notes}</p>}
        <div className="memory-actions">
          <TextLink to={'/monitoring/timeline?' + new URLSearchParams({ item: monitor.id })}>View timeline</TextLink>
          {monitor.kind === 'event' && monitor.eventId && <TextLink to={eventDetailsPath(monitor.eventId)}>Open M6 event</TextLink>}
          <button className="button button-secondary" type="button" aria-label={(kind === 'event' ? 'Remove ' : 'Unfollow ') + monitor.name}
            onClick={() => remove(monitor.id)}>{kind === 'event' ? 'Remove' : 'Unfollow'}</button>
        </div>
        {kind !== 'event' && <details open>
          <summary>Matched developments</summary>
          <Timeline data={data} entries={monitorTimeline(data, monitor, ownerId)}/>
        </details>}
      </article>)}
    </div>
  </Panel>;
}

function MemoryViews({ section, data, ownerId }: { section: string; data: MemoryDataset; ownerId: string }) {
  const [added, setAdded] = useState<readonly Monitor[]>([]);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const monitors = [...added, ...data.monitors].filter(item => item.ownerId === ownerId && !removed.includes(item.id));

  function save(draft: MonitorDraft) {
    const result = createMonitor(data, ownerId, monitors, draft);
    if (!result.ok) return result.message;
    setAdded(previous => [result.monitor, ...previous]);
    setRemoved(previous => previous.filter(id => id !== result.monitor.id));
    return null;
  }

  function remove(id: string) {
    setAdded(previous => previous.filter(item => item.id !== id));
    setRemoved(previous => [...previous, id]);
  }

  const kind = section === '' ? 'event' : section === 'companies' ? 'company' : 'topic';
  if (section === 'timeline') return <TimelineView data={data} ownerId={ownerId} monitors={monitors}/>;
  if (section === 'themes') {
    const themes = emergingThemes(data, monitors, ownerId);
    return <Panel title="Evidence groups" subtitle="Grouped from matched sample news and market observations.">
      <div className="memory-body">
        {!themes.length && <ResourceState kind="empty" message="No theme groups match your saved interests."/>}
        {themes.map(theme => <article className="memory-card" key={theme.id}>
          <div className="memory-card-header">
            <h3>{theme.title}</h3>
            <Badge tone={theme.status === 'limited' ? 'warning' : 'neutral'}>{theme.status === 'limited' ? 'Limited evidence' : 'Candidate theme'}</Badge>
          </div>
          <p className="memory-meta">Evidence window: {formatEventTime(theme.firstSeen)} to {formatEventTime(theme.lastSeen)}</p>
          <p>{theme.newsCount} news {theme.newsCount === 1 ? 'reference' : 'references'} · {theme.marketCount} market {theme.marketCount === 1 ? 'observation' : 'observations'}</p>
          <p>Matched interests: {theme.monitorNames.join(', ')}</p>
          <details open><summary>Contributing developments</summary><Timeline data={data} entries={theme.entries}/></details>
        </article>)}
      </div>
    </Panel>;
  }
  return <>
    <MonitorForm key={kind} kind={kind} data={data} save={save}/>
    <MonitorList kind={kind} data={data} ownerId={ownerId} monitors={monitors.filter(item => item.kind === kind)} remove={remove}/>
  </>;
}

function TimelineView({ data, ownerId, monitors }: { data: MemoryDataset; ownerId: string; monitors: readonly Monitor[] }) {
  const [params, setParams] = useSearchParams();
  const selected = params.get('item') ?? monitors[0]?.id ?? '';
  const monitor = monitors.find(item => item.id === selected);
  return <Panel title="Matched developments">
    <div className="memory-body">
      <Field label="Timeline scope">
        <select value={monitor?.id ?? ''} disabled={!monitors.length}
          onChange={change => setParams({ item: change.target.value })}>
          {!monitor && <option value="" disabled>{monitors.length ? 'Choose a saved item' : 'No saved items'}</option>}
          {monitors.map(item => <option value={item.id} key={item.id}>{item.kind === 'company' ? item.assetId + ' · ' : ''}{item.name}</option>)}
        </select>
      </Field>
      {monitor ? <><h3>{monitor.name}</h3><Timeline data={data} entries={monitorTimeline(data, monitor, ownerId)}/></>
        : <ResourceState kind="empty" message="Choose an available saved event, company or topic."/>}
    </div>
  </Panel>;
}

function MemoryWorkspace({ ownerId }: { ownerId: string }) {
  const match = useMatch('/monitoring/:section?');
  const section = match ? sections.find(item => item.id === (match.params.section ?? '')) : undefined;
  const load = useCallback(() => loadMemory(ownerId), [ownerId]);
  const { data, loading, error, refresh } = useResource(load);

  return <PageLayout eyebrow="EVENT MEMORY MONITORING" title={section?.title ?? 'Monitoring page unavailable'}
    description={section?.description ?? 'Choose an Event Memory section.'} action={<PreviewIndicator/>}>
    <div className="memory-workspace">
      <nav className="memory-tabs" aria-label="Event Memory sections">
        {sections.map(item => <NavLink key={item.id} end to={'/monitoring' + (item.id ? '/' + item.id : '')}>{item.label}</NavLink>)}
      </nav>
      <p className="memory-meta">Sample evidence only. Changes reset when you leave this preview or reload.</p>
      {!section ? <ResourceState kind="empty" message="This Event Memory section is unavailable."/>
        : loading ? <ResourceState kind="loading" message="Loading Event Memory"/>
          : error ? <ResourceState kind="error" message="Monitoring evidence could not be loaded." onRetry={refresh}/>
            : data && <MemoryViews data={data} ownerId={ownerId} section={section.id}/>}
    </div>
  </PageLayout>;
}

export default function MemoryPreview() {
  const { session } = useAuth();
  return session.user ? <MemoryWorkspace key={session.user.id} ownerId={session.user.id}/> : null;
}
