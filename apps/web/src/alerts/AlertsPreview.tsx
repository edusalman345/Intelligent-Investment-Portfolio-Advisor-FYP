import { Bell, History, ListOrdered, MessagesSquare } from 'lucide-react';
import { useCallback, useState } from 'react';
import { NavLink, useMatch } from 'react-router-dom';
import { useAuth } from '../auth';
import { DataTable, FilterBar, PageLayout, PreviewIndicator, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { formatRelevancePercent } from '../relevance/model';
import { Badge, Field, Panel, TextLink } from '../ui';
import { AlertAssistant } from './AlertAssistant';
import { AlertDetails, AlertPriorityBadge, AlertStatusBadge, AlertTime, alertDetailPath, statusLabels } from './AlertDetails';
import {
  alertCategories, alertPriorities, filterAlerts, loadAlerts, updateAlertStatus,
  type AlertCategory, type AlertDataset, type AlertPriority, type AlertStatus, type PreviewAlert,
} from './model';
import './alerts.css';

const sections = [
  { id: '', label: 'Inbox', title: 'Alerts Inbox', description: 'Review sample developments tied to your portfolio, watchlist and monitors.', icon: Bell },
  { id: 'priorities', label: 'Priorities', title: 'Alert Prioritization', description: 'Inspect assigned priorities and the evidence behind their ordering.', icon: ListOrdered },
  { id: 'assistant', label: 'Assistant', title: 'Natural-Language Assistant', description: 'Ask a supported sample question and trace the scripted answer to its evidence.', icon: MessagesSquare },
  { id: 'history', label: 'History', title: 'Alert History', description: 'Review when alerts were generated, read or dismissed during this preview.', icon: History },
] as const;

interface Filters {
  priority: AlertPriority | '';
  category: AlertCategory | '';
  portfolioId: string;
  status: AlertStatus | '';
}

const initialFilters: Filters = { priority: '', category: '', portfolioId: '', status: '' };
const statuses: readonly AlertStatus[] = ['unread', 'read', 'dismissed'];

function AlertFilters({ filters, rows, change, includeDismissed }: {
  filters: Filters;
  rows: readonly PreviewAlert[];
  change: (next: Filters) => void;
  includeDismissed: boolean;
}) {
  const portfolios = new Map(rows.filter(row => row.target.kind === 'portfolio').map(row => [row.target.id, row.target.name]));
  return <FilterBar label="Alert filters">
    <Field label="Priority"><select value={filters.priority}
      onChange={event => change({ ...filters, priority: event.target.value as Filters['priority'] })}>
      <option value="">All priorities</option>
      {alertPriorities.map(value => <option key={value}>{value}</option>)}
    </select></Field>
    <Field label="Category"><select value={filters.category}
      onChange={event => change({ ...filters, category: event.target.value as Filters['category'] })}>
      <option value="">All categories</option>
      {alertCategories.map(value => <option key={value}>{value}</option>)}
    </select></Field>
    <Field label="Portfolio"><select value={filters.portfolioId}
      onChange={event => change({ ...filters, portfolioId: event.target.value })}>
      <option value="">All targets</option>
      {[...portfolios].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></Field>
    <Field label="Status"><select value={filters.status}
      onChange={event => change({ ...filters, status: event.target.value as Filters['status'] })}>
      <option value="">All statuses</option>
      {statuses.filter(status => includeDismissed || status !== 'dismissed')
        .map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
    </select></Field>
    <button type="button" className="button button-secondary" onClick={() => change(initialFilters)}>Clear filters</button>
  </FilterBar>;
}

function AlertsList({ mode, alerts, ownerId }: { mode: 'inbox' | 'priorities' | 'history'; alerts: readonly PreviewAlert[]; ownerId: string }) {
  const [filters, setFilters] = useState(initialFilters);
  const isHistory = mode === 'history';
  const isPriority = mode === 'priorities';
  const owned = alerts.filter(alert => alert.ownerId === ownerId && (isHistory || alert.status !== 'dismissed'));
  const rows = filterAlerts(owned, ownerId, filters, isPriority ? 'priority' : 'recent');
  return <>
    {mode === 'inbox' && <div className="alerts-summary">
      <div><Bell size={22} aria-hidden="true"/><div><strong>{owned.filter(alert => alert.status === 'unread').length} unread</strong><p>Across your sample interests</p></div></div>
      <TextLink to="/alerts/priorities">Compare priorities</TextLink>
    </div>}
    {isPriority && <p className="alerts-method">Assigned priorities run from High to Low. Equal priorities are ordered by recency. Unavailable assessments appear last.</p>}
    <AlertFilters filters={filters} rows={owned} change={setFilters} includeDismissed={isHistory}/>
    {!rows.length ? <ResourceState kind="empty" message="No alerts match these filters."/>
      : isHistory ? <Panel title="Recorded activity" className="alerts-history">
        <DataTable caption="Alert history records" rows={rows} rowKey={row => row.id} columns={[
          { header: 'Alert', cell: row => <><TextLink to={alertDetailPath(row.id)}>{row.title}</TextLink><p>{row.target.name}</p>
            {row.target.availability !== 'available' && <Badge tone="warning">{row.target.availability === 'archived' ? 'Archived' : 'Unavailable'}</Badge>}</> },
          { header: 'Priority', cell: row => <AlertPriorityBadge priority={row.priority}/> },
          { header: 'Status', cell: row => <AlertStatusBadge status={row.status}/> },
          { header: 'Generated', cell: row => <AlertTime time={row.generatedAt}/> },
          { header: 'Read', cell: row => <AlertTime time={row.readAt}/> },
          { header: 'Dismissed', cell: row => <AlertTime time={row.dismissedAt}/> },
        ]}/>
      </Panel>
        : <ol className="alerts-list" aria-label={isPriority ? 'Priority order' : 'Inbox alerts'}>
          {rows.map(alert => <li key={alert.id} className="panel alerts-card" data-alert-status={alert.status}>
            <div className="alerts-card-head">
              <div><p className="alerts-meta">{alert.category} · <AlertTime time={alert.generatedAt}/></p>
                <h2><TextLink to={alertDetailPath(alert.id)}>{alert.title}</TextLink></h2></div>
              <div className="alerts-inline"><AlertPriorityBadge priority={alert.priority}/><AlertStatusBadge status={alert.status}/></div>
            </div>
            <p><span className="alerts-target-kind">{alert.target.kind}</span> · {alert.target.name}</p>
            <p className="alerts-meta">Affected assets · {alert.assetIds.length ? alert.assetIds.join(', ') : 'Unavailable'}</p>
            {isPriority && <div className="alerts-rationale">
              <p>{alert.priorityRationale}</p>
              <ul className="alerts-factors">{alert.priorityFactors.map(factor => <li key={factor}>{factor}</li>)}</ul>
              <p className="alerts-meta">Event significance · {alert.event.significance.level ?? 'Unavailable'} · Portfolio relevance · {formatRelevancePercent(alert.portfolioRelevance?.score ?? null)}</p>
            </div>}
          </li>)}
        </ol>}
  </>;
}

export function AlertsWorkspace({ ownerId, loadAlertsForOwner = loadAlerts }: {
  ownerId: string;
  loadAlertsForOwner?: (id: string) => Promise<AlertDataset>;
}) {
  const match = useMatch('/alerts/:section?/:id?');
  const key = match && !match.params.id ? match.params.section ?? '' : undefined;
  const section = sections.find(item => item.id === key);
  const detailId = match?.params.section === 'detail' ? match.params.id : undefined;
  const load = useCallback(() => loadAlertsForOwner(ownerId), [loadAlertsForOwner, ownerId]);
  const { data, loading, error, refresh } = useResource(load);

  return <PageLayout eyebrow="INTELLIGENT ALERTS ASSISTANT" title={detailId ? 'Alert Detail' : section?.title ?? 'Alerts page unavailable'}
    description={detailId ? 'Review what triggered the sample alert and inspect the supporting evidence.'
      : section?.description ?? 'Choose an Alerts Assistant section.'}
    action={<PreviewIndicator/>}>
    <div className="alerts-workspace">
      <nav className="alerts-tabs" aria-label="Alerts Assistant sections">
        {sections.map(({ id, label, icon: Icon }) => <NavLink key={id} end to={'/alerts' + (id ? '/' + id : '')}>
          <Icon aria-hidden="true" size={16}/>{label}
        </NavLink>)}
      </nav>
      <p className="alerts-meta">Sample alerts and conversations reset when you leave this preview or reload.</p>
      {!section && !detailId ? <ResourceState kind="empty" message="This Alerts Assistant section is unavailable."/>
        : loading ? <ResourceState kind="loading" message="Loading Alerts Assistant"/>
          : error || (data && data.ownerId !== ownerId) ? <ResourceState kind="error" message="The sample alerts could not be loaded." onRetry={refresh}/>
            : data && <AlertViews data={data} ownerId={ownerId} section={section?.id} detailId={detailId}/>}
    </div>
  </PageLayout>;
}

function AlertViews({ data, ownerId, section, detailId }: {
  data: AlertDataset;
  ownerId: string;
  section: typeof sections[number]['id'] | undefined;
  detailId: string | undefined;
}) {
  const [alerts, setAlerts] = useState(data.alerts);
  const selected = detailId ? alerts.find(row => row.id === detailId && row.ownerId === ownerId) : undefined;
  return <>
    {detailId ? selected ? <AlertDetails alert={selected} evidence={data.evidence}
      changeStatus={status => setAlerts(current => updateAlertStatus(current, ownerId, selected.id, status))}/>
      : <ResourceState kind="empty" message="This alert is unavailable for your preview session."/>
      : section !== 'assistant' && <AlertsList key={section} alerts={alerts} ownerId={ownerId} mode={section || 'inbox'}/>}
    <div hidden={section !== 'assistant'}><AlertAssistant data={data} ownerId={ownerId}/></div>
  </>;
}

export default function AlertsPreview() {
  const { session } = useAuth();
  return session.user ? <AlertsWorkspace key={session.user.id} ownerId={session.user.id}/> : null;
}
