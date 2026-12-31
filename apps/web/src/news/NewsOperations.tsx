import { useCallback, useRef, useState, type FormEvent } from 'react';
import { DataTable, FilterBar, FinancialMetric, PageLayout, ResourceState, StatusIndicator, type TableColumn } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { Badge, Field, Notice, Panel } from '../ui';
import type { NewsAdapter, NewsCollectionRun, NewsSource } from './model';
import './news-operations.css';

const pakistanTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Karachi',
});
const sourceHealth = {
  ready: { label: 'Ready', tone: 'green' },
  degraded: { label: 'Degraded', tone: 'warning' },
  unavailable: { label: 'Unavailable', tone: 'warning' },
} as const;

function RunTime({ value }: { value: string | null }) {
  if (!value || !Number.isFinite(Date.parse(value))) return <span>Not available</span>;
  return <time dateTime={value}>{pakistanTime.format(new Date(value))}</time>;
}

function collectionColumns(sources: readonly NewsSource[]): TableColumn<NewsCollectionRun>[] {
  const sourceNames = new Map(sources.map(source => [source.id, source.name]));
  return [
    { header: 'Source', cell: run => <strong>{sourceNames.get(run.sourceId) ?? 'Unknown source'}</strong> },
    {
      header: 'Run window (PKT)',
      cell: run => <div className="news-run-notes">
        <span>Started <RunTime value={run.startedAt}/></span>
        {run.finishedAt && <span>Finished <RunTime value={run.finishedAt}/></span>}
      </div>,
    },
    {
      header: 'Outcome',
      cell: run => <div className="news-run-notes">
        <span><StatusIndicator status={run.status}/></span>
        {run.message && <span className="news-run-message">{run.message}</span>}
      </div>,
    },
    { header: 'Received', numeric: true, cell: run => run.received },
    { header: 'Accepted', numeric: true, cell: run => run.accepted },
    { header: 'Duplicates', numeric: true, cell: run => run.duplicates },
  ];
}

export function NewsOperations({ adapter }: { adapter: NewsAdapter }) {
  const load = useCallback(() => adapter.loadOperations(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  const [sourceId, setSourceId] = useState('');
  const [collecting, setCollecting] = useState(false);
  const [result, setResult] = useState<NewsCollectionRun | null>(null);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const pending = useRef(false);
  const archive = data?.sources.some(source => source.id === 'world-bank-pk');
  const selectedSource = data?.sources.find(source => source.id === sourceId);

  async function collect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSource || pending.current || loading || error) return;
    pending.current = true;
    setCollecting(true);
    setCollectionError(null);
    setResult(null);
    try {
      setResult(await adapter.requestCollection(selectedSource.id));
      refresh();
    } catch {
      setCollectionError('Collection could not start. Try again.');
    } finally {
      pending.current = false;
      setCollecting(false);
    }
  }

  return <PageLayout eyebrow="FINANCIAL NEWS PROCESSING" title="News operations"
    description="Review source availability, collection outcomes and duplicate counts."
    action={data && <Badge>{data.sources.some(source => source.id === 'gov-uk-pk') ? 'Pakistan public sources' : archive ? 'World Bank archive' : 'Synthetic data'}</Badge>}>
    {!data && loading && <ResourceState kind="loading" message="Loading news operations…"/>}
    {error && <ResourceState kind="error" message="News operations could not be loaded." onRetry={refresh}/>}
    {data && <>
      <div className="news-operations-summary">
        <FinancialMetric label="Configured sources" value={String(data.sources.length)}/>
        <FinancialMetric label="Ready sources" value={String(data.sources.filter(source => source.health === 'ready').length)}/>
        <FinancialMetric label="Recorded collection runs" value={String(data.runs.length)}/>
      </div>
      {data.discovery && <Panel title="Issuer discovery" subtitle="SYS | Systems Limited newsroom">
        <p>Official sitemap links for review. First seen means discovery during this server session.
          These links have no verified publication time and are excluded from analysis.</p>
        {data.discovery.unavailable && <Notice>Index unavailable. Any remaining links are from an earlier check.</Notice>}
        {data.discovery.checkedAt && <p>Last successful check <RunTime value={data.discovery.checkedAt}/></p>}
        <ul>{data.discovery.links.map(item=><li key={item.url}>
          <a className="text-link" href={item.url} target="_blank" rel="noopener noreferrer">{item.url.split('/').at(-1)?.replaceAll('-',' ')}</a>
          {' | First seen '}<RunTime value={item.firstSeen}/>
        </li>)}</ul>
      </Panel>}
      <Panel title="News sources" subtitle={'Current availability of configured feeds'}>
        <div className="news-operations-section">
          {data.sources.length ? <ul className="news-operations-sources">
            {data.sources.map(source => <li key={source.id}>
              <div className="news-operations-source-heading">
                <strong>{source.name}</strong>
                <Badge tone={sourceHealth[source.health].tone}>{sourceHealth[source.health].label}</Badge>
              </div>
              <p>{source.description}</p>
            </li>)}
          </ul> : <ResourceState kind="empty" message="No news sources are configured."/>}
          <form className="news-operations-form" onSubmit={event => { void collect(event); }} aria-busy={collecting}>
            <FilterBar label={'Collection request'}>
              <Field label="News source">
                <select aria-describedby={'collection-preview-help'}
                  value={sourceId} onChange={event => setSourceId(event.target.value)}
                  disabled={loading || collecting || Boolean(error) || !data.sources.length}>
                  <option value="">Select a source</option>
                  {data.sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}
                </select>
              </Field>
              <div className="news-operations-submit">
                <button type="submit" className="button button-primary" disabled={loading || collecting || !selectedSource || Boolean(error)}>
                  {collecting ? 'Submitting…' : 'Request collection'}
                </button>
              </div>
            </FilterBar>
            <p className="muted" id="collection-preview-help">Collection saves source reports and run history.</p>
          </form>
          {collectionError && <Notice>{collectionError}</Notice>}
          {result && (result.status === 'failed'
            ? <Notice>{result.message ?? 'Collection failed. See the run history below.'}</Notice>
            : result.message ? <Notice>{result.message}</Notice> : <Notice tone="success">{result.status === 'completed' ? 'Collection completed.' : 'Collection started.'}</Notice>)}
        </div>
      </Panel>
      <Panel title="Collection runs" subtitle="Run times are shown in Pakistan Standard Time">
        {data.runs.length ? <DataTable caption="News collection run history" rows={data.runs}
          rowKey={run => run.id} columns={collectionColumns(data.sources)}/>
          : <ResourceState kind="empty" message="No collection runs are available."/>}
      </Panel>
    </>}
  </PageLayout>;
}
