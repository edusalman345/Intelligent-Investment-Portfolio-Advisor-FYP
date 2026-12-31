import { useAuth } from '../auth';
import { VolumeModels } from './VolumeModels';
import { NewsActivity } from './NewsActivity';
import { HeadlineAnalysis } from './HeadlineAnalysis';
import { HistoricalAnalysis } from './HistoricalAnalysis';
import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import {
  AssetSelector, ConfidenceIndicator, DataTable, EvidenceList, FilterBar, FinancialMetric,
  PageLayout, ResourceState, StatusIndicator, type TableColumn,
} from '../foundation/Primitives';
import { money } from '../format';
import { useResource } from '../hooks';
import { Badge, Field, Notice, Panel } from '../ui';
import { filterSignals, type IntelligenceAdapter, type IntelligenceSignals, type Signal, type SignalKind } from './model';

const kinds = {
  sentiment: { name: 'Sentiment', title: 'Sentiment analysis', path: 'sentiment', description: 'Review classifications and confidence alongside the original article evidence.' },
  anomaly: { name: 'Anomaly', title: 'Anomaly detection', path: 'anomalies', description: 'Compare unusual market or news activity with its baseline and review the supporting evidence.' },
  trend: { name: 'Activity trend', title: 'Activity trends', path: 'trends', description: 'Explore recent trading volume and news activity over the recorded lookback windows.' },
};
const amountFormat = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' });

function observationTime(value: string) {
  return Number.isFinite(Date.parse(value)) ? `${dateFormat.format(new Date(value))} PKT` : 'Unavailable';
}

function measurement(value: number | null, unit: string) {
  if (value === null || !Number.isFinite(value)) return 'Unavailable';
  return unit === 'PKR' ? money(String(value), 'PKR') : `${amountFormat.format(value)} ${unit}`;
}

function SignalState({ status }: { status: Signal['status'] }) {
  switch (status) {
    case 'low-confidence': return <Badge tone="warning">Low confidence</Badge>;
    case 'insufficient': return <Badge tone="warning">Insufficient data</Badge>;
    case 'failed': return <StatusIndicator status="failed"/>;
    case 'ready': return <Badge tone="green">Ready</Badge>;
  }
}

function SignalResult({ signal }: { signal: Signal }) {
  switch (signal.kind) {
    case 'sentiment': return <>{signal.classification ?? (signal.status === 'low-confidence' ? 'Classification withheld' : 'Unclassified')}</>;
    case 'anomaly': return <>{signal.severity ? `${signal.severity} · ${signal.stream}` : signal.stream}</>;
    case 'trend': return <>{signal.direction ?? 'Unavailable'}</>;
  }
}

function useSignals(adapter: IntelligenceAdapter) {
  return useResource(useCallback(() => adapter.loadSignals(), [adapter]));
}

export function IntelligenceOverview({ adapter, preview }: { adapter: IntelligenceAdapter; preview: boolean }) {
  const { data, loading, error, refresh } = useSignals(adapter);
  const recent = [...(data?.signals ?? [])].sort((left, right) => right.observedAt.localeCompare(left.observedAt)).slice(0, 6);
  return <PageLayout eyebrow="ML INTELLIGENCE" title="Intelligence"
    description="Review recent PSX sentiment, anomalies and activity signals."
    action={preview && data?.synthetic !== false && <Badge tone="demo">Synthetic data</Badge>}>
    <HistoricalAnalysis/>
    {loading ? <ResourceState kind="loading" message="Loading intelligence"/>
      : error ? <ResourceState kind="error" message="Intelligence could not be loaded." onRetry={refresh}/>
      : !data?.signals.length ? <ResourceState kind="empty" message={data?.synthetic === false ? "Open Sentiment analysis to review available headlines." : "No active signals. An administrator must train and activate a synthetic batch."}/> : <>
        <div className="intelligence-metrics">{Object.entries(kinds).map(([kind, value]) => <FinancialMetric
          key={kind} label={`${value.name} signals`} value={String(data.signals.filter(signal => signal.kind === kind).length)}/>)}</div>
        <Panel title="Recent signals" subtitle="Select a signal to open its analysis and evidence">
          <DataTable caption="Recent intelligence signals" rows={recent} rowKey={signal => signal.id} columns={[
            { header: 'Signal', cell: signal => <Link className="text-link" to={`/intelligence/${kinds[signal.kind].path}?${new URLSearchParams({ signal: signal.id })}`}>{signal.title}</Link> },
            { header: 'Asset', cell: signal => assetName(data, signal.assetId) },
            { header: 'Type', cell: signal => kinds[signal.kind].name },
            { header: 'Observed', cell: signal => observationTime(signal.observedAt) },
            { header: 'Status', cell: signal => <SignalState status={signal.status}/> },
          ]}/>
        </Panel>
      </>}
  </PageLayout>;
}

function assetName(data: IntelligenceSignals, id: string) {
  return data.assets.find(asset => asset.id === id)?.symbol ?? 'Unavailable';
}

export function SignalScreen({ adapter, kind, preview }: { adapter: IntelligenceAdapter; kind: SignalKind; preview: boolean }) {
  const { data, loading, error, refresh } = useSignals(adapter);
  const {session}=useAuth();
  return <PageLayout eyebrow="ML INTELLIGENCE" title={kinds[kind].title} description={kinds[kind].description} action={preview && data?.synthetic !== false && <Badge tone="demo">Synthetic data</Badge>}>
    {kind !== 'sentiment' && <HistoricalAnalysis/>}
    {kind==='anomaly' && session.user?.role==='ADMIN' && data?.synthetic===false && <VolumeModels mode="active"/>}
    {loading ? <ResourceState kind="loading" message="Loading signals"/>
      : error ? <ResourceState kind="error" message="Signals could not be loaded." onRetry={refresh}/>
      : data?.synthetic === false ? (kind === 'sentiment' ? <HeadlineAnalysis/>
        : <NewsActivity/>)
      : data?.signals.length ? <SignalResults data={data} kind={kind}/> : <ResourceState kind="empty" message="No active signals. An administrator must train and activate a synthetic batch."/>}
  </PageLayout>;
}

function SignalResults({ data, kind }: { data: IntelligenceSignals; kind: SignalKind }) {
  const [query, setQuery] = useSearchParams();
  const assetId = query.get('asset') ?? '';
  const from = query.get('from') ?? '';
  const to = query.get('to') ?? '';
  const invalid = Boolean(from && to && from > to);
  const signals = invalid ? [] : filterSignals(data.signals, { kind, assetId, from, to });
  const requested = query.get('signal');
  const active = signals.find(signal => signal.id === requested) ?? signals[0];

  function select(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'signal') next.delete('signal');
    setQuery(next, { replace: true });
  }

  const columns: readonly TableColumn<Signal>[] = [
    { header: 'Signal', cell: signal => <button type="button" className="intelligence-inspect"
      aria-pressed={active?.id === signal.id} aria-label={`Inspect ${signal.title}`} onClick={() => select('signal', signal.id)}>{signal.title}</button> },
    { header: 'Asset', cell: signal => assetName(data, signal.assetId) },
    { header: 'Result', cell: signal => <SignalResult signal={signal}/> },
    { header: 'Observed', cell: signal => observationTime(signal.observedAt) },
    { header: 'Status', cell: signal => <SignalState status={signal.status}/> },
  ];
  return <>
    <Panel title="Filter signals" subtitle="Observation dates use Pakistan Standard Time">
      <div className="intelligence-filters">
        <FilterBar label="Signal filters">
          <AssetSelector options={[{ id: 'all', label: 'All PSX assets' }, ...data.assets.map(asset => ({ id: asset.id, label: asset.symbol }))]}
            value={assetId || 'all'} onChange={value => select('asset', value === 'all' ? '' : value)}/>
          <Field label="From date"><input type="date" value={from} onChange={event => select('from', event.target.value)}/></Field>
          <Field label="To date"><input type="date" value={to} onChange={event => select('to', event.target.value)}/></Field>
          <button className="button button-secondary intelligence-clear" type="button" disabled={!assetId && !from && !to}
            onClick={() => setQuery(new URLSearchParams(), { replace: true })}>Clear filters</button>
        </FilterBar>
      </div>
    </Panel>
    {invalid ? <Notice>Choose a From date on or before the To date.</Notice>
      : !active ? <ResourceState kind="empty" message="No signals match these filters."/>
      : <>
        <Panel title="Signals"><DataTable caption={`${kinds[kind].title} signals`} rows={signals} rowKey={signal => signal.id} columns={columns}/></Panel>
        <SignalDetail signal={active} data={data}/>
      </>}
  </>;
}

function SignalDetail({ signal, data }: { signal: Signal; data: IntelligenceSignals }) {
  return <>
    <Panel title="Signal detail" subtitle={signal.title} action={<SignalState status={signal.status}/>}>
      <div className="intelligence-detail">
        <dl className="intelligence-facts">
          <div><dt>Asset</dt><dd>{assetName(data, signal.assetId)}</dd></div>
          <div><dt>Observed</dt><dd>{observationTime(signal.observedAt)}</dd></div>
          {data.evaluatedAt && <div><dt>Evaluated</dt><dd>{observationTime(data.evaluatedAt)}</dd></div>}
          <div><dt>Model version</dt><dd>{signal.modelVersion}</dd></div>
          {signal.kind === 'sentiment' && <>
            <div><dt>Classification</dt><dd><SignalResult signal={signal}/></dd></div>
            <div><dt>Confidence</dt><dd><ConfidenceIndicator confidence={signal.confidence}/></dd></div>
          </>}
          {signal.kind === 'trend' && <div><dt>Analysis window (PKT)</dt><dd>{signal.window.from} to {signal.window.to}</dd></div>}
          {signal.kind === 'anomaly' && <>
            <div><dt>Stream</dt><dd>{signal.stream}</dd></div>
            <div><dt>Severity</dt><dd>{signal.severity ?? 'Unavailable'}</dd></div>
            <div><dt>Observed value</dt><dd>{measurement(signal.observed, signal.unit)}</dd></div>
            <div><dt>Baseline</dt><dd>{measurement(signal.baseline, signal.unit)}</dd></div>
            <div><dt>Baseline window (PKT)</dt><dd>{signal.baselineWindow.from} to {signal.baselineWindow.to}</dd></div>
            <div><dt>Magnitude</dt><dd>{signal.magnitude ?? 'Unavailable'}</dd></div>
          </>}
          {signal.kind === 'trend' && <>
            <div><dt>Measure</dt><dd>{signal.measure}</dd></div>
            <div><dt>Direction</dt><dd><SignalResult signal={signal}/></dd></div>
            <div><dt>Strength</dt><dd>{signal.strength ?? 'Unavailable'}</dd></div>
            <div><dt>Coverage</dt><dd>{signal.coverage ?? 'Unavailable'}</dd></div>
          </>}
        </dl>
        {signal.note && <Notice tone={signal.status === 'failed' ? 'error' : 'info'}>{signal.note}</Notice>}
      </div>
    </Panel>
    {signal.kind === 'trend' && <ActivityHistory signal={signal}/>}
    {signal.kind === 'anomaly' && signal.marketEvidence.length > 0 && <Panel title="Market evidence">
      <div className="intelligence-detail"><EvidenceList items={signal.marketEvidence.map((item, index) => ({ ...item, id: `${signal.id}-observation-${index}` }))}/></div>
    </Panel>}
    <ArticleEvidencePanel ids={signal.articleIds} data={data}/>
  </>;
}

function ArticleEvidencePanel({ ids, data }: { ids: readonly string[]; data: IntelligenceSignals }) {
  const items = data.articles.filter(article => ids.includes(article.id));
  return <Panel title="Article evidence" subtitle="Open the source record in Financial News">
    {items.length ? <ul className="intelligence-evidence">{items.map(article => <li key={article.id}>
      <Link className="text-link" to={article.href}>{article.title}</Link>
      <small>{article.source} · {article.publishedAt ? observationTime(article.publishedAt) : 'Publication time unavailable'}</small>
    </li>)}</ul> : <p className="intelligence-detail">No article evidence is available for this signal.</p>}
  </Panel>;
}

function ActivityHistory({ signal }: { signal: Extract<Signal, { kind: 'trend' }> }) {
  const points = signal.points;
  return <Panel title="Historical activity" subtitle={`${signal.measure} · Pakistan Standard Time`}>
    {points.length ? <>
      <div className="intelligence-chart">
        <Line aria-label={`${signal.measure} over the analysis window`} role="img" data={{
          labels: points.map(point => point.date),
          datasets: [{ label: signal.measure, data: points.map(point => point.value), borderColor: '#177b69', tension: 0, pointRadius: 2 }],
        }} options={{ responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } }, scales: {
          x: { ticks: { maxTicksLimit: 4, autoSkipPadding: 12, maxRotation: 0 } }, y: { beginAtZero: true },
        } }}/>
      </div>
      <details className="intelligence-chart-table"><summary>View activity data table</summary>
        <DataTable caption="Historical activity observations" rows={points} rowKey={point => point.date} columns={[
          { header: 'Date (PKT)', cell: point => point.date },
          { header: signal.measure, cell: point => amountFormat.format(point.value), numeric: true },
        ]}/>
      </details>
    </> : <ResourceState kind="empty" message="There are no observations for this window."/>}
  </Panel>;
}
