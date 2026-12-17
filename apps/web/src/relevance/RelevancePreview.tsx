import { useCallback, useState } from 'react';
import { Link, NavLink, useMatch, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { createEventFixtureAdapter } from '../events/fixtures';
import { eventDetailsPath, formatEventTime } from '../events/model';
import {
  AssetSelector, FilterBar, FinancialMetric, PageLayout, PortfolioSelector, PreviewIndicator, ResourceState,
} from '../foundation/Primitives';
import { useResource } from '../hooks';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { Badge, Field, Panel } from '../ui';
import { createRelevanceFixtureAdapter } from './fixtures';
import {
  filterImpacts, filterMappings, formatRelevancePercent, ownedPortfolios, relevanceScore,
  type RelevanceAdapter, type RelevanceDataset,
} from './model';
import { EventContext, HistoryView, MappingView, PortfolioView, ScoreView, SectorView } from './RelevanceViews';
import './relevance.css';

const sections = [
  { id: '', label: 'Overview', title: 'Impact & Relevance', description: 'Explore how PSX events connect to assets, sectors and sample portfolios.' },
  { id: 'assets', label: 'Asset mapping', title: 'Asset-Event Mapping', description: 'Inspect PSX issuer relationships and candidates that need more evidence.' },
  { id: 'portfolio', label: 'Portfolio relevance', title: 'Portfolio Relevance Analysis', description: 'Review which holdings in your sample portfolio are covered by the event evidence.' },
  { id: 'sectors', label: 'Sector impact', title: 'Sector Impact Analysis', description: 'Review possible sector effects and the evidence behind each direction.' },
  { id: 'history', label: 'Historical comparison', title: 'Historical Comparison', description: 'Compare the selected event with earlier PSX examples.' },
  { id: 'scores', label: 'Relevance scoring', title: 'Relevance Scoring', description: 'Inspect the inputs, availability and version of the sample portfolio relevance assessment.' },
] as const;

type Section = (typeof sections)[number];

function sectionPath(section: string) {
  return section ? `/relevance/${section}` : '/relevance';
}

function Selection({ label, empty, value, options, onChange }: {
  label: string; empty: string; value: string; options: readonly { id: string; label: string }[]; onChange: (id: string) => void;
}) {
  return <Field label={label}>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={options.length === 0}>
      <option value="">{empty}</option>
      {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </Field>;
}

function Overview({ data, ownerId, portfolioId, eventId, params }: {
  data: RelevanceDataset; ownerId: string; portfolioId: string; eventId: string; params: URLSearchParams;
}) {
  return <Panel title="Event register" subtitle="Choose an event to inspect its relevance and links to the source records.">
    <ul className="relevance-cards">
      {data.analyses.map(({ event, mappings, impacts }) => {
        const next = new URLSearchParams(params);
        next.set('event', event.id);
        next.delete('comparison');
        const score = relevanceScore(data, ownerId, portfolioId, event.id);
        const assets = [...new Set(mappings.flatMap(item => item.assetId ? [item.assetId] : []))];
        return <li key={event.id}>
          <div className="relevance-item-heading">
            <h3><Link className="text-link" to={{ pathname: '/relevance/assets', search: next.toString() }}>{event.title}</Link></h3>
            {eventId === event.id && <Badge>Selected</Badge>}
          </div>
          <p>{formatEventTime(event.occurredAt)} · {assets.join(', ') || 'Asset links unavailable'} · {impacts.length} sector {impacts.length === 1 ? 'assessment' : 'assessments'}</p>
          <div className="relevance-item-heading">
            <Badge>Synthetic score {formatRelevancePercent(score?.score ?? null)}</Badge>
            <Link className="text-link" to={eventDetailsPath(event.id)}>M6 source record</Link>
          </div>
        </li>;
      })}
    </ul>
  </Panel>;
}

function RelevanceContent({ data, ownerId, section, params, onChange }: {
  data: RelevanceDataset;
  ownerId: string;
  section: Section;
  params: URLSearchParams;
  onChange: (key: string, value: string) => void;
}) {
  const eventParam = params.get('event');
  const requestedEvent = eventParam ?? data.analyses[0]?.event.id;
  const analysis = data.analyses.find(item => item.event.id === requestedEvent);
  const portfolios = ownedPortfolios(data, ownerId);
  const requestedPortfolio = params.get('portfolio') ?? portfolios[0]?.id;
  const portfolio = portfolios.find(item => item.id === requestedPortfolio);
  const portfolioScore = portfolio && analysis && relevanceScore(data, ownerId, portfolio.id, analysis.event.id);
  const selectedAsset = params.get('asset') ?? '';
  const assetId = data.evidence.assets.some(asset => asset.id === selectedAsset) ? selectedAsset : '';
  const selectedSector = params.get('sector') ?? '';
  const sectorId = data.sectors.some(sector => sector.id === selectedSector) ? selectedSector : '';
  const comparisons = analysis?.comparisons ?? [];
  const requestedComparison = params.get('comparison') ?? comparisons[0]?.eventId;
  const comparison = comparisons.find(item => item.eventId === requestedComparison);
  const showPortfolio = section.id === '' || section.id === 'portfolio' || section.id === 'scores';
  const showMappings = section.id === 'assets' || section.id === 'sectors';

  if (!data.analyses.length) return <ResourceState kind="empty" message="No event records are available for relevance analysis."/>;

  return <>
    <FilterBar label="Analysis filters">
      <Selection label="Event" empty="Select an event" value={analysis?.event.id ?? ''}
        options={data.analyses.map(({ event }) => ({ id: event.id, label: event.title }))} onChange={value => onChange('event', value)}/>
      {showPortfolio && <PortfolioSelector label="Owned sample portfolio" options={portfolios.map(item => ({ id: item.id, label: item.name }))}
        value={portfolio?.id ?? ''} onChange={value => onChange('portfolio', value)}/>}
      {showMappings && <>
        <AssetSelector label="PSX asset" options={[{ id: 'all', label: 'All PSX assets' },
          ...data.evidence.assets.map(asset => ({ id: asset.id, label: asset.symbol }))]}
          value={assetId || 'all'} onChange={value => onChange('asset', value === 'all' ? '' : value)}/>
        <Selection label="Sector" empty="All sectors" value={sectorId}
          options={data.sectors.map(sector => ({ id: sector.id, label: sector.name }))} onChange={value => onChange('sector', value)}/>
      </>}
      {section.id === 'history' && <Selection label="Earlier event" empty={comparisons.length ? 'Select a comparison' : 'No comparable events'}
        value={comparison?.eventId ?? ''} options={comparisons.map(item => ({
          id: item.eventId, label: data.evidence.events.find(event => event.id === item.eventId)?.title ?? 'Earlier event unavailable',
        }))} onChange={value => onChange('comparison', value)}/>}
    </FilterBar>
    {!analysis ? <ResourceState kind="empty" message="The requested M6 event is unavailable. Select an event from the list."/> : <>
      <EventContext analysis={analysis}/>
      {section.id === '' && <>
        <div className="relevance-metrics">
          <FinancialMetric label="Asset mappings" value={String(analysis.mappings.length)} detail="Includes uncertain and unresolved links"/>
          <FinancialMetric label="Sectors assessed" value={String(analysis.impacts.length)} detail="Synthetic impact hypotheses"/>
          <FinancialMetric label="Owned sample portfolios" value={String(portfolios.length)} detail={portfolio?.name ?? 'Select an available portfolio'}/>
        </div>
        <Overview data={data} ownerId={ownerId} portfolioId={portfolio?.id ?? ''} eventId={analysis.event.id} params={params}/>
      </>}
      {section.id === 'assets' && <MappingView data={data} analysis={analysis}
        mappings={filterMappings(analysis.mappings, data.sectors, assetId, sectorId)}/>}
      {section.id === 'portfolio' && <PortfolioView data={data} analysis={analysis} portfolio={portfolio} score={portfolioScore}/>}
      {section.id === 'sectors' && <SectorView data={data} analysis={analysis}
        impacts={filterImpacts(analysis.impacts, data.sectors, assetId, sectorId)}/>}
      {section.id === 'history' && <HistoryView data={data} analysis={analysis} comparison={comparison}/>}
      {section.id === 'scores' && <ScoreView data={data} portfolio={portfolio}
        score={portfolioScore}/>}
    </>}
  </>;
}

export function RelevanceWorkspace({ adapter, ownerId }: { adapter: RelevanceAdapter; ownerId: string }) {
  const [params, setParams] = useSearchParams();
  const match = useMatch('/relevance/:section?');
  const section = sections.find(item => item.id === (match?.params.section ?? ''));
  const load = useCallback(() => adapter.loadRelevance(ownerId), [adapter, ownerId]);
  const { data, loading, error, refresh } = useResource(load);

  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key === 'event') next.delete('comparison');
    setParams(next, { replace: true });
  }

  return <PageLayout eyebrow="IMPACT RELEVANCE ENGINE" title={section?.title ?? 'Relevance page unavailable'}
    description={section?.description ?? 'Choose a section to continue.'} action={<PreviewIndicator/>}>
    <div className="relevance-workspace">
      <nav className="relevance-tabs" aria-label="Impact Relevance sections">
        {sections.map(item => <NavLink key={item.id} end to={{ pathname: sectionPath(item.id), search: params.toString() }}>
          {item.label}
        </NavLink>)}
      </nav>
      {!match || !section ? <ResourceState kind="empty" message="This relevance section could not be found."/>
        : loading ? <ResourceState kind="loading" message="Loading relevance preview"/>
        : error ? <ResourceState kind="error" message="Relevance data could not be loaded." onRetry={refresh}/>
        : data && <RelevanceContent data={data} ownerId={ownerId} section={section} params={params} onChange={change}/>}
    </div>
  </PageLayout>;
}

export default function RelevancePreview() {
  const { session } = useAuth();
  const [adapter] = useState(() => createRelevanceFixtureAdapter(
    createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())),
  ));
  return session.user ? <RelevanceWorkspace key={session.user.id} ownerId={session.user.id} adapter={adapter}/> : null;
}
