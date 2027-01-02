import { GNewsPanel } from './GNewsPanel';
import { useCallback } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { EvidenceList, FilterBar, PageLayout, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { Badge, Field, Notice, Panel } from '../ui';
import { filterNews, type NewsAdapter, type NewsArticle, type NewsArticleGroup, type NewsFeed, type NewsFilters } from './model';

const displayTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});

function NewsTime({ value }: { value: string | null }) {
  return value && Number.isFinite(Date.parse(value))
    ? <time dateTime={value}>{displayTime.format(new Date(value))} PKT</time> : 'Not provided';
}

function feedLabel(feed: NewsFeed) {
  if (feed.synthetic !== false) return 'Synthetic data';
  return feed.sources.some(source => source.id === 'gov-uk-pk') ? 'Pakistan public sources' : 'World Bank archive';
}

function sourceName(feed: NewsFeed, id: string) {
  return feed.sources.find(source => source.id === id)?.name ?? 'Source unavailable';
}

function AssetLabels({ feed, article }: { feed: NewsFeed; article: NewsArticle }) {
  const assets = feed.assets.filter(asset => article.assetIds.includes(asset.id));
  return assets.length ? <ul className="news-asset-labels" aria-label="Related PSX tickers">
    {assets.map(asset => <li key={asset.id}><Badge>{asset.symbol}</Badge></li>)}
  </ul> : null;
}

function NewsStory({ group, feed, search, sourceId }: {
  group: NewsArticleGroup; feed: NewsFeed; search: string; sourceId: string;
}) {
  const article = group.canonical;
  const duplicateCount = group.duplicates.length;
  const storyLink = { pathname: `/news/${encodeURIComponent(article.id)}`, search };
  return <article className="news-story">
    <div className="news-story-meta"><Badge>{article.category}</Badge><span>{sourceName(feed, article.sourceId)}</span>
      <span>{article.publishedAt ? <NewsTime value={article.publishedAt}/> : 'Publication time unavailable'}</span></div>
    <h2><Link to={storyLink}>{article.title}</Link></h2>
    {article.summary && <p>{article.summary}</p>}
    <AssetLabels feed={feed} article={article}/>
    {duplicateCount > 0 && <details>
      <summary>{duplicateCount} duplicate {duplicateCount === 1 ? 'report' : 'reports'}</summary>
      <ul className="news-report-list">{group.duplicates.map(report => <li key={report.id}>
        <strong>{report.title}</strong>
        <span>{sourceName(feed, report.sourceId)} · <NewsTime value={report.publishedAt}/></span>
      </li>)}</ul>
    </details>}
    {sourceId && sourceId !== article.sourceId && <p className="news-filter-match">A duplicate report matches {sourceName(feed, sourceId)}.</p>}
  </article>;
}

function NewsFeedContent({ feed }: { feed: NewsFeed }) {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const filters: NewsFilters = {
    category: params.get('category') ?? '',
    sourceId: params.get('sourceId') ?? '',
    assetId: params.get('assetId') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    dateBasis: params.get('dateBasis') === 'published' ? 'published' : params.get('dateBasis') === 'source' ? 'source' : 'ingested',
  };
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const groups = invalidRange ? [] : filterNews(feed.groups, filters);
  function setFilter(field: keyof NewsFilters, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value); else next.delete(field);
    setParams(next, { replace: true });
  }
  return <>
    {feed.sbpReferences?.length && <Panel title="State Bank of Pakistan" subtitle="Manually verified references. Additional links outside the collected stories.">
      <ul>{feed.sbpReferences.map(item=><li key={item.date}>{item.date} | {item.url &&
        <a className="text-link" href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>}
        {item.url?.startsWith('https://www.bis.org/') ? ' (BIS speech archive)' : ' (SBP statement, PDF)'}</li>)}</ul>
    </Panel>}
    {filters.dateBasis === 'source' && <Notice tone="info">The World Bank reports approval dates. GOV.UK timestamps may reflect updates. Issuer dates refer to documents or decisions. BIS dates indicate publication by BIS.</Notice>}
    <Panel title="Filter stories" subtitle="Dates use Pakistan Standard Time">
      <div className="news-filters">
        <FilterBar label="News filters">
          <Field label="Category"><select value={filters.category} onChange={event => setFilter('category', event.target.value)}>
            <option value="">All categories</option>{feed.categories.map(category => <option key={category}>{category}</option>)}
          </select></Field>
          <Field label="Source"><select value={filters.sourceId} onChange={event => setFilter('sourceId', event.target.value)}>
            <option value="">All sources</option>{feed.sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}
          </select></Field>
          <Field label="Asset"><select value={filters.assetId} onChange={event => setFilter('assetId', event.target.value)}>
            <option value="">All PSX assets</option>{feed.assets.map(asset => <option key={asset.id} value={asset.id}>{asset.symbol}</option>)}
          </select></Field>
          <Field label="Date field"><select value={filters.dateBasis}
            onChange={event => setFilter('dateBasis', event.target.value === 'ingested' ? '' : event.target.value)}>
            <option value="ingested">Collected</option><option value="published">Published</option>
            {feed.synthetic === false && <option value="source">Source date</option>}
          </select></Field>
          <Field label="From date"><input type="date" value={filters.from} onChange={event => setFilter('from', event.target.value)}/></Field>
          <Field label="To date"><input type="date" value={filters.to} onChange={event => setFilter('to', event.target.value)}/></Field>
          <button type="button" className="button button-secondary news-clear"
            disabled={!filters.category && !filters.sourceId && !filters.assetId && !filters.from && !filters.to && filters.dateBasis === 'ingested'}
            onClick={() => setParams(new URLSearchParams(), { replace: true })}>Clear filters</button>
        </FilterBar>
      </div>
    </Panel>
    {invalidRange ? <Notice>Choose a From date on or before the To date.</Notice> : <>
      <p className="news-count" role="status">{groups.length} {groups.length === 1 ? 'story' : 'stories'}</p>
      {groups.length ? <div className="news-list">{groups.map(group => <NewsStory key={group.canonical.id} group={group} feed={feed} search={search} sourceId={filters.sourceId}/>)}</div>
        : <ResourceState kind="empty" message="No stories match these filters."/>}
    </>}
  </>;
}

export function NewsFeedPage({ adapter, showOperations }: { adapter: NewsAdapter; showOperations: boolean }) {
  const load = useCallback(() => adapter.loadFeed(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  return <PageLayout eyebrow="MARKETS & RESEARCH" title="Financial news"
    description={data?.synthetic === false ? 'Pakistan financial updates from public sources. Issuer reports are curated. Publication times appear when available.' : 'Browse fictional company and sector stories set in the Pakistan market.'}
    action={<div className="news-page-actions">{data && <Badge>{feedLabel(data)}</Badge>}{showOperations && <Link className="button button-secondary" to="/news/operations">News operations</Link>}</div>}>
    {loading ? <ResourceState kind="loading" message="Loading news"/>
      : error ? <ResourceState kind="error" message={error} onRetry={refresh}/>
      : data ? <>{data.synthetic===false && <GNewsPanel operator={showOperations}/>}<NewsFeedContent feed={data}/></> : <ResourceState kind="empty" message="No news stories are available."/>}
  </PageLayout>;
}

export function NewsArticleRoute({ adapter }: { adapter: NewsAdapter }) {
  const { id } = useParams();
  return <NewsArticlePage key={id} id={id ?? ''} adapter={adapter}/>;
}

function NewsArticlePage({ adapter, id }: { adapter: NewsAdapter; id: string }) {
  const { search } = useLocation();
  const load = useCallback(async () => {
    const [feed, group] = await Promise.all([adapter.loadFeed(), adapter.loadArticle(id)]);
    return { feed, group };
  }, [adapter, id]);
  const { data, loading, error, refresh } = useResource(load);
  const article = data?.group?.canonical;
  return <>
    <Link className="back-link" to={{ pathname: '/news', search }}>Back to news</Link>
    <PageLayout eyebrow="FINANCIAL NEWS" title={article?.title ?? 'Article'} description={article?.summary ?? 'Source reports and PSX context'} action={data && <Badge>{feedLabel(data.feed)}</Badge>}>
      {loading ? <ResourceState kind="loading" message="Loading article"/>
        : error ? <ResourceState kind="error" message={error} onRetry={refresh}/>
        : data?.group ? <ArticleDetails group={data.group} feed={data.feed}/>
        : <ResourceState kind="empty" message="This article is unavailable."/>}
    </PageLayout>
  </>;
}

function ArticleDetails({ group, feed }: { group: NewsArticleGroup; feed: NewsFeed }) {
  const article = group.canonical;
  const assets = feed.assets.filter(asset => article.assetIds.includes(asset.id));
  return <>
    <div className="news-detail-grid">
      <Panel title="Publication metadata">
        <dl className="news-metadata">
          {feed.synthetic === false && article.url?.startsWith('https://www.gov.uk/government/news/') &&
            <div><dt>Original record</dt><dd><a href={article.url} rel="noreferrer">GOV.UK announcement</a>
              {' / '}<a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" rel="noreferrer">OGL v3.0</a></dd></div>}
          {feed.synthetic === false && article.url?.startsWith('https://projects.worldbank.org/') &&
            <div><dt>Original record</dt><dd><a href={article.url} rel="noreferrer">World Bank project</a></dd></div>}
          {article.url && ['pk-references','bis-sbp'].includes(article.sourceId) &&
            <div><dt>Original record</dt><dd><a href={article.url} rel="noreferrer">{new URL(article.url).hostname}</a></dd></div>}
          {article.sourceDate && <div><dt>Source date</dt><dd>{article.sourceDate}</dd></div>}
          {article.processingStatus && <div><dt>Processing status</dt><dd>{article.processingStatus}</dd></div>}
          {article.processedAt && <div><dt>Processed</dt><dd><NewsTime value={article.processedAt}/></dd></div>}
          {!!article.sectors?.length && <div><dt>Issuer sectors</dt><dd>{article.sectors.join(', ')}</dd></div>}
          <div><dt>Source</dt><dd>{sourceName(feed, article.sourceId)}</dd></div>
          <div><dt>Category</dt><dd><Badge>{article.category}</Badge>{article.categoryConfidence !== undefined && <span> {Math.round(article.categoryConfidence * 100)}% rule confidence</span>}{article.categoryMethod && <span> · {article.categoryMethod}</span>}</dd></div>
          <div><dt>Published</dt><dd><NewsTime value={article.publishedAt}/></dd></div>
          <div><dt>First seen</dt><dd><NewsTime value={article.discoveredAt}/></dd></div>
          <div><dt>Collected</dt><dd><NewsTime value={article.ingestedAt}/></dd></div>
        </dl>
      </Panel>
      <Panel title="Related PSX assets">
        {assets.length ? <ul className="news-detail-assets">{assets.map(asset => <li key={asset.id}>
          <Badge>{asset.symbol}</Badge><span>{asset.name}</span>
        </li>)}</ul> : <p className="news-panel-copy">No PSX assets are linked to this story.</p>}
      </Panel>
    </div>
    <Panel title="Source reports" subtitle={group.duplicates.length ? 'Canonical story and duplicate coverage' : 'Canonical story'}>
      <div className="news-panel-copy"><EvidenceList items={[article, ...group.duplicates].map((report, index) => ({
        id: report.id,
        title: report.title,
        source: `${index === 0 ? 'Canonical' : 'Duplicate'} · ${sourceName(feed, report.sourceId)}`,
        ...(report.href ? { href: report.href } : {}),
        ...(report.publishedAt ? { asOf: report.publishedAt } : {}),
      }))}/></div>
    </Panel>
  </>;
}
