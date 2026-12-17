import { useCallback, useState } from 'react';
import { Link, NavLink, useMatch, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { createEventFixtureAdapter } from '../events/fixtures';
import { fixtureDataAdapter } from '../foundation/data';
import { FilterBar, PageLayout, PortfolioSelector, PreviewIndicator, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';
import { Field, Notice, TextLink } from '../ui';
import { createRiskFixtureAdapter } from './fixtures';
import { ownedRiskSnapshots, type RiskAdapter, type RiskDataset } from './model';
import { AllocationView, ConcentrationView, CoverageNotice, ExposureView, IndicatorsView, OverviewView, SnapshotStatus, VolatilityView } from './RiskViews';
import './risk.css';

const sections = [
  { id: '', label: 'Overview', title: 'Portfolio Risk Overview', description: 'Review allocation, concentration, volatility and input coverage for your selected sample portfolio.' },
  { id: 'allocation', label: 'Allocation', title: 'Portfolio Allocation Analysis', description: 'Inspect the composition and valuation of sample PSX holdings.' },
  { id: 'concentration', label: 'Concentration', title: 'Concentration Analysis', description: 'See which holdings and sectors account for the largest shares.' },
  { id: 'volatility', label: 'Volatility', title: 'Volatility Analysis', description: 'Explore simulated volatility across supported historical windows.' },
  { id: 'exposure', label: 'Exposure', title: 'Exposure Analysis', description: 'Review valued holdings, sector exposure and event links from M7.' },
  { id: 'indicators', label: 'Risk indicators', title: 'Risk Indicators', description: 'Inspect each indicator’s definition, timestamp and input coverage.' },
] as const;

type Section = (typeof sections)[number];

function Selection({ label, empty, value, options, onChange }: {
  label: string; empty: string; value: string; options: readonly { id: string; label: string }[]; onChange: (value: string) => void;
}) {
  return <Field label={label}><select value={value} onChange={event => onChange(event.target.value)} disabled={!options.length}>
    <option value="">{empty}</option>
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></Field>;
}

function RiskContent({ data, ownerId, section, params, change }: {
  data: RiskDataset; ownerId: string; section: Section; params: URLSearchParams; change: (key: string, value: string) => void;
}) {
  const snapshots = ownedRiskSnapshots(data, ownerId);
  const portfolioId = params.get('portfolio') ?? snapshots[0]?.portfolio.id;
  const snapshot = snapshots.find(item => item.portfolio.id === portfolioId);
  const peers = snapshots.filter(item => item.portfolio.id !== portfolioId);
  const requestedComparison = params.get('compare') ?? '';
  const comparison = peers.find(item => item.portfolio.id === requestedComparison);
  const windows = snapshot?.volatility ?? [];
  const windowId = params.get('period') ?? windows[0]?.id;
  const window = windows.find(item => item.id === windowId);
  const allocationView = params.get('view') === 'table' ? 'table' : 'chart';
  const assets = snapshot?.positions.map(({ holding }) => ({ id: holding.assetId, label: holding.symbol })) ?? [];
  const sectors = data.taxonomy.map(sector => ({ id: sector.id, label: sector.name }));
  const events = data.relevance.analyses.map(({ event }) => ({ id: event.id, label: event.title }));
  const selection = (key: string, options: readonly { id: string }[]) => {
    const value = params.get(key) ?? '';
    return options.some(item => item.id === value) ? value : '';
  };
  const filters = {
    assetId: selection('asset', assets), sectorId: selection('sector', sectors), eventId: selection('event', events),
  };

  if (!snapshots.length) return <ResourceState kind="empty" message="No sample portfolio risk snapshots are available for this session."/>;

  return <>
    <FilterBar label="Risk analysis filters">
      <PortfolioSelector label="Owned sample portfolio" options={snapshots.map(({ portfolio }) => ({ id: portfolio.id, label: portfolio.name }))}
        value={snapshot?.portfolio.id ?? ''} onChange={value => change('portfolio', value)}/>
      {section.id === 'volatility' && <Selection label="Historical window" empty="Choose a window" options={windows}
        value={window?.id ?? ''} onChange={value => change('period', value)}/>}
      {section.id === 'exposure' && snapshot && <>
        <Selection label="PSX asset" empty="All holdings" options={assets} value={filters.assetId} onChange={value => change('asset', value)}/>
        <Selection label="Sector" empty="All sectors" options={sectors} value={filters.sectorId} onChange={value => change('sector', value)}/>
        <Selection label="M7 event" empty="All events" options={events} value={filters.eventId} onChange={value => change('event', value)}/>
        <Selection label="Compare portfolio" empty="Choose another portfolio"
          options={peers.map(({ portfolio }) => ({ id: portfolio.id, label: portfolio.name }))}
          value={comparison?.portfolio.id ?? ''} onChange={value => change('compare', value)}/>
      </>}
    </FilterBar>
    {!snapshot ? <ResourceState kind="empty" message="This sample portfolio is unavailable in your session."/> : <>
      <SnapshotStatus snapshot={snapshot}/>
      <CoverageNotice snapshot={snapshot}/>
      {!snapshot.positions.length ? <ResourceState kind="empty" message="This sample portfolio has no holdings to analyze."/> : <>
        {section.id === '' && <OverviewView snapshot={snapshot} data={data}/>}
        {section.id === 'allocation' && <AllocationView snapshot={snapshot} data={data} view={allocationView}
          holdingId={params.get('holding') ?? ''} onView={value => change('view', value)}/>}
        {section.id === 'concentration' && <ConcentrationView snapshot={snapshot} data={data}/>}
        {section.id === 'volatility' && <VolatilityView window={window}/>}
        {section.id === 'exposure' && <>
          {requestedComparison && !comparison && <Notice tone="info">This comparison portfolio is unavailable in your session.</Notice>}
          <ExposureView snapshot={snapshot} data={data} filters={filters} comparison={comparison}/>
        </>}
        {section.id === 'indicators' && <IndicatorsView snapshot={snapshot}/>}
      </>}
      <nav className="risk-related" aria-label="Related modules">
        <TextLink to="/portfolios">Open M2 Portfolios</TextLink>
        <TextLink to={`/relevance/portfolio?${new URLSearchParams({ portfolio: snapshot.portfolio.id })}`}>Open M7 portfolio relevance</TextLink>
      </nav>
    </>}
  </>;
}

export function RiskWorkspace({ adapter, ownerId }: { adapter: RiskAdapter; ownerId: string }) {
  const match = useMatch('/risk/:section?');
  const section = match ? sections.find(item => item.id === (match.params.section ?? '')) : undefined;
  const [params, setParams] = useSearchParams();
  const load = useCallback(() => adapter.loadRisk(ownerId), [adapter, ownerId]);
  const { data, loading, error, refresh } = useResource(load);

  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key === 'portfolio') {
      for (const name of ['holding', 'asset', 'sector', 'event', 'compare']) next.delete(name);
    }
    setParams(next, { replace: true });
  }

  return <PageLayout eyebrow="PORTFOLIO RISK ANALYSIS" title={section?.title ?? 'Risk page unavailable'}
    description={section?.description ?? 'Choose a portfolio risk section to continue.'} action={<PreviewIndicator/>}>
    <div className="risk-workspace">
      <nav className="risk-tabs" aria-label="Portfolio Risk sections">
        {sections.map(item => <NavLink key={item.id} end to={{ pathname: item.id ? `/risk/${item.id}` : '/risk', search: params.toString() }}>{item.label}</NavLink>)}
      </nav>
      {!section ? <ResourceState kind="empty" message="This portfolio risk section could not be found."/>
        : loading ? <ResourceState kind="loading" message="Loading portfolio risk preview"/>
        : error ? <ResourceState kind="error" message="Portfolio risk data could not be loaded." onRetry={refresh}/>
        : data && <RiskContent data={data} ownerId={ownerId} section={section} params={params} change={change}/>}
      <Link className="text-link" to="/modules">Back to Modules</Link>
    </div>
  </PageLayout>;
}

export default function RiskPreview() {
  const { session } = useAuth();
  const [adapter] = useState(() => createRiskFixtureAdapter(createRelevanceFixtureAdapter(
    createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())),
  ), fixtureDataAdapter));
  return session.user ? <RiskWorkspace key={session.user.id} ownerId={session.user.id} adapter={adapter}/> : null;
}
