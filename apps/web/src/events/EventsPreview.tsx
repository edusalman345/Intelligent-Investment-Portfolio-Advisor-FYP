import { useCallback, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { AssetSelector, FilterBar, FinancialMetric, PageLayout, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { api } from '../api';
import { Badge, Field, Notice, Panel } from '../ui';
import { EventDetail } from './EventDetail';
import {
  compareEventsByRecency, eventDetailsPath, eventStatusLabels, filterEvents, formatEventTime,
  type DetectedEvent, type EventAdapter, type EventDataset,
} from './model';
import './events.css';

function previewPage(synthetic: boolean | undefined, title: string, description: string, children: ReactNode, action?: ReactNode) {
  return <PageLayout eyebrow="EVENT DETECTION ENGINE" title={title} description={description}
    action={<div className="events-page-actions">{synthetic !== undefined && <Badge>{synthetic ? 'Synthetic data' : 'World Bank archive'}</Badge>}{action}</div>}>{children}</PageLayout>;
}

function EventCards({ events, data }: { events: readonly DetectedEvent[]; data: EventDataset }) {
  return <ul className="events-cards" aria-label="Event results">{events.map(event => {
    const evidence = event.evidence[0];
    const article = evidence?.kind === 'article' ? data.articles.find(item => item.id === evidence.id) : undefined;
    const signal = evidence?.kind === 'signal' ? data.signals.find(item => item.id === evidence.id) : undefined;
    const observation = evidence?.kind === 'observation' ? data.observations.find(item => item.id === evidence.id) : undefined;
    const assets = data.assets.filter(asset => event.assetIds.includes(asset.id));
    const date = event.occurredAt ? formatEventTime(event.occurredAt) : 'Occurrence time unavailable';
    return <li key={event.id}>
      <article className="events-card">
        <div className="events-card-meta"><span>{date}</span>
          <Badge tone={event.status === 'identified' ? 'green' : 'warning'}>{eventStatusLabels[event.status]}</Badge>
        </div>
        <h3><Link className="text-link" to={eventDetailsPath(event.id)}>{event.title}</Link></h3>
        <p>{event.summary}</p>
        <div className="events-card-tags">
          <Badge>{event.classifications.map(item => item.label).join(' / ') || 'Unclassified'}</Badge>
          {event.significance.level && <Badge>{event.significance.level} significance</Badge>}
          {assets.map(asset => <Badge key={asset.id}>{asset.symbol}</Badge>)}
        </div>
        {(article || signal || observation) && <div className="events-card-evidence">
          <span>Evidence</span>
          {article ? <Link className="text-link" to={article.href}>{article.title}</Link>
            : signal ? <Link className="text-link" to={signal.href}>{signal.title}</Link>
              : observation?.title}
          {event.evidence.length > 1 && <small>{event.evidence.length} references</small>}
        </div>}
      </article>
    </li>;
  })}</ul>;
}

function Overview({ data }: { data: EventDataset }) {
  const identified = data.events.filter(event => event.status === 'identified');
  const classificationCounts = new Map<string, number>();
  for (const event of data.events) {
    const labels = new Set<string>(event.classifications.map(item => item.label));
    if (!labels.size) labels.add('Unclassified');
    for (const label of labels) classificationCounts.set(label, (classificationCounts.get(label) ?? 0) + 1);
  }
  const recent = [...data.events].sort(compareEventsByRecency).slice(0, 3);
  return previewPage(data?.synthetic, 'Event Detection', 'Review detected financial developments and the evidence behind them.', <>
    <div className="events-metrics">
      <FinancialMetric label="Event records" value={String(data.events.length)}/>
      <FinancialMetric label="Identified events" value={String(identified.length)}/>
      <FinancialMetric label="Records with uncertainty or errors" value={String(data.events.length - identified.length)}/>
    </div>
    <Panel title="Classification breakdown">
      {classificationCounts.size ? <ul className="events-classifications">
        {[...classificationCounts].sort(([left], [right]) => left.localeCompare(right)).map(([label, count]) =>
          <li key={label}><Link className="text-link" to={'/events/feed?' + new URLSearchParams({ type: label })}>{label}</Link><Badge>{count}</Badge></li>)}
      </ul> : <ResourceState kind="empty" message="No event classifications are available."/>}
    </Panel>
    <Panel title="Recent events" subtitle="Ordered by detection time">
      {recent.length ? <EventCards events={recent} data={data}/> : <ResourceState kind="empty" message="No event records are available."/>}
    </Panel>
  </>, <Link className="button button-primary" to="/events/feed">Browse events</Link>);
}

function SelectFilter({ label, value, options, onChange }: {
  label: string; value: string; options: readonly { id: string; label: string }[]; onChange: (value: string) => void;
}) {
  return <Field label={label}><select value={value} onChange={event => onChange(event.target.value)}>
    <option value="">Any</option>
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></Field>;
}

function filterDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value ? value : '';
}

function Feed({ data }: { data: EventDataset }) {
  const [params, setParams] = useSearchParams();
  const types = [...new Set(data.events.flatMap(event => event.classifications.length
    ? event.classifications.map(item => item.label) : ['Unclassified']))].sort();
  const companies = data.entities.filter(entity => entity.kind === 'Company' && entity.status === 'resolved');
  const levels = ['High', 'Moderate', 'Low', 'Unassessed'];

  function selected(key: string, options: readonly string[]) {
    const value = params.get(key) ?? '';
    return options.includes(value) ? value : '';
  }

  const filters = {
    query: params.get('q') ?? '',
    type: selected('type', types),
    companyId: selected('company', companies.map(company => company.id)),
    assetId: selected('asset', data.assets.map(asset => asset.id)),
    from: filterDate(params.get('from')),
    to: filterDate(params.get('to')),
    significance: selected('significance', levels),
  };
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const detected = invalidRange ? [] : [...filterEvents(data, filters)].sort(compareEventsByRecency);
  function changeFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  }
  return previewPage(data?.synthetic, 'Detected events', 'Search event records and filter by occurrence date, classification or PSX coverage.', <>
    <Panel title="Filter events" subtitle="Occurrence dates use Pakistan Standard Time. Date filters exclude records with unknown occurrence dates.">
      <div className="events-filter-wrap">
        <FilterBar label="Event filters">
          <Field label="Search events"><input type="search" value={filters.query} onChange={event => changeFilter('q', event.target.value)}/></Field>
          <SelectFilter label="Event type" value={filters.type} options={types.map(type => ({ id: type, label: type }))} onChange={value => changeFilter('type', value)}/>
          <SelectFilter label="Company" value={filters.companyId} options={companies.map(company => ({ id: company.id, label: company.name }))} onChange={value => changeFilter('company', value)}/>
          <AssetSelector options={[{ id: 'all', label: 'Any PSX asset' }, ...data.assets.map(asset => ({ id: asset.id, label: asset.symbol }))]}
            value={filters.assetId || 'all'} onChange={value => changeFilter('asset', value === 'all' ? '' : value)}/>
          <Field label="From date"><input type="date" value={filters.from} onChange={event => changeFilter('from', event.target.value)}/></Field>
          <Field label="To date"><input type="date" value={filters.to} onChange={event => changeFilter('to', event.target.value)}/></Field>
          <SelectFilter label="Significance" value={filters.significance} options={levels.map(level => ({ id: level, label: level }))} onChange={value => changeFilter('significance', value)}/>
          <button type="button" className="button button-secondary events-clear" disabled={!Object.values(filters).some(Boolean)}
            onClick={() => setParams(new URLSearchParams(), { replace: true })}>Clear filters</button>
        </FilterBar>
      </div>
    </Panel>
    {invalidRange ? <Notice>Choose a From date on or before the To date.</Notice>
      : <Panel title="Event results" action={<Badge>{detected.length} {detected.length === 1 ? 'record' : 'records'}</Badge>}>
        {detected.length ? <EventCards events={detected} data={data}/> : <ResourceState kind="empty" message="No events match these filters."/>}
      </Panel>}
  </>);
}

function DetailRoute({ data }: { data: EventDataset }) {
  const { id } = useParams();
  const event = data.events.find(item => item.id === id);
  return event ? <EventDetail dataset={data} event={event} preview={data.synthetic === undefined}/>
    : previewPage(data?.synthetic, 'Event unavailable', 'This event record could not be found.', <Link className="text-link" to="/events/feed">Back to events feed</Link>);
}

function EventsWorkspace({ adapter }: { adapter: EventAdapter }) {
  const load = useCallback(() => adapter.loadEvents(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  return <>
    <nav className="events-nav" aria-label="Event Detection sections">
      <NavLink to="/events" end>Overview</NavLink>
      <NavLink to="/events/feed">Events feed</NavLink>
    </nav>
    {loading ? previewPage(data?.synthetic, 'Event Detection', 'Loading the event workspace.', <ResourceState kind="loading" message="Loading events"/>)
      : error ? previewPage(data?.synthetic, 'Event Detection', 'Event records are temporarily unavailable.',
        <ResourceState kind="error" message="Events could not be loaded." onRetry={refresh}/>)
      : data && <Routes>
        <Route index element={<Overview data={data}/>}/>
        <Route path="feed" element={<Feed data={data}/>}/>
        <Route path=":id" element={<DetailRoute data={data}/>}/>
        <Route path="*" element={previewPage(data?.synthetic, 'Event unavailable', 'This page could not be found.', <Link className="text-link" to="/events/feed">Back to events feed</Link>)}/>
      </Routes>}
  </>;
}

const eventsApi: EventAdapter = { loadEvents: () => api.get<EventDataset>('events') };

// M7-M12 development previews reference their original example IDs. They never
// substitute for a failed API request or appear in the functional events feed.
const legacyDetail = import.meta.env.DEV ? {
  async loadEvents() {
    const [{ createEventFixtureAdapter }, { createIntelligenceFixtureAdapter }, { createNewsFixtureAdapter }] =
      await Promise.all([import('./fixtures'), import('../intelligence/fixtures'), import('../news/fixtures')]);
    return createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())).loadEvents();
  },
} : null;

export default function EventsPreview() {
  const { pathname } = useLocation();
  const example = legacyDetail && /^\/events\/(energy-briefing|energy-wire-review|bank-deposit-note|pso-volume-observation|cement-freight-note|technology-dispatch|cement-screening-attempt)$/.test(pathname);
  return <EventsWorkspace key={example ? 'example' : 'api'} adapter={example && legacyDetail ? legacyDetail : eventsApi}/>;
}
