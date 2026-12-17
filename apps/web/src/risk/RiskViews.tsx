import { Link } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { AllocationValueChart } from '../charts';
import { EventEvidenceItems } from '../events/EventDetail';
import { eventDetailsPath, formatEventTime } from '../events/model';
import { money, quantity } from '../format';
import { ConfidenceIndicator, DataTable, FinancialMetric, ResourceState } from '../foundation/Primitives';
import { formatRelevancePercent as percent } from '../relevance/model';
import { Badge, Notice, Panel, TextLink } from '../ui';
import { eventExposures, filterRiskPositions, isPricedPosition, pricedCoverage, type PortfolioRiskSnapshot, type RiskDataset, type RiskPosition, type VolatilityWindow } from './model';

export function riskPath(section: string, portfolioId: string, filters: Record<string, string> = {}) {
  return `/risk${section ? `/${section}` : ''}?${new URLSearchParams({ portfolio: portfolioId, ...filters })}`;
}

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{formatEventTime(value)}</time>;
}

function sectorName(data: RiskDataset, id: string | null) {
  return data.taxonomy.find(sector => sector.id === id)?.name ?? 'Sector unavailable';
}

function currencyValue(value: string | null, snapshot: PortfolioRiskSnapshot) {
  return value === null ? 'Unavailable' : money(value, snapshot.portfolio.baseCurrency);
}

export function SnapshotStatus({ snapshot }: { snapshot: PortfolioRiskSnapshot }) {
  const priced = pricedCoverage(snapshot.positions);
  return <section className="risk-snapshot" aria-labelledby="risk-snapshot-heading">
    <div>
      <h2 id="risk-snapshot-heading">{snapshot.portfolio.name}</h2>
      <p>{snapshot.source} · Valued <Timestamp value={snapshot.portfolio.holdingsAsOf}/></p>
    </div>
    <div className="risk-inline">
      <Badge>{snapshot.portfolio.baseCurrency}</Badge>
      <Badge tone={snapshot.portfolio.freshness === 'stale' ? 'warning' : 'neutral'}>
        {snapshot.portfolio.freshness === 'stale' ? 'Stale snapshot' : 'Current in sample'}
      </Badge>
      <Badge tone={priced < snapshot.positions.length ? 'warning' : 'neutral'}>{priced} of {snapshot.positions.length} holdings priced</Badge>
    </div>
  </section>;
}

export function CoverageNotice({ snapshot }: { snapshot: PortfolioRiskSnapshot }) {
  const missing = snapshot.positions.filter(row => !isPricedPosition(row));
  if (!missing.length) return null;
  return <Notice tone="info"><strong>Partially priced</strong> · {missing.map(row => row.holding.symbol).join(', ')} {missing.length === 1 ? 'has' : 'have'} no sample valuation. Priced shares describe the valued holdings only. Whole-portfolio metrics may be unavailable.</Notice>;
}

export function OverviewView({ snapshot, data }: { snapshot: PortfolioRiskSnapshot; data: RiskDataset }) {
  const { portfolio } = snapshot;
  const largest = snapshot.indicators.find(indicator => indicator.id === 'single-holding');
  const daily = snapshot.indicators.find(indicator => indicator.id === 'daily-volatility');
  return <>
    <div className="risk-metrics">
      <FinancialMetric label="Priced equity value" value={snapshot.pricedValue} currency={portfolio.baseCurrency}
        detail="Valued sample holdings"/>
      <FinancialMetric label="Largest holding share" value={largest?.value ?? null}
        detail="Requires complete portfolio pricing"/>
      <FinancialMetric label="Latest simulated daily volatility" value={daily?.value ?? null}
        detail="Most recent point in the preset series"/>
    </div>
    <div className="risk-overview-grid">
      <Panel title="Allocation summary" action={<TextLink to={riskPath('allocation', portfolio.id)}>Open allocation</TextLink>}>
        <SectorTable data={data} snapshot={snapshot} sectorId=""/>
      </Panel>
      <Panel title="Analysis coverage" subtitle="Sample inputs and availability">
        <div className="risk-body">
          <dl className="risk-facts">
            <div><dt>Holdings snapshot</dt><dd><Timestamp value={portfolio.holdingsAsOf}/></dd></div>
            <div><dt>Analysis timestamp</dt><dd><Timestamp value={snapshot.assessedAt}/></dd></div>
            <div><dt>Daily returns available</dt><dd>{snapshot.volatility[0]?.availableReturns ?? 0} of {snapshot.volatility[0]?.expectedReturns ?? 0}</dd></div>
          </dl>
          <TextLink to={riskPath('indicators', portfolio.id)}>Inspect risk indicators</TextLink>
        </div>
      </Panel>
    </div>
  </>;
}

function PositionTable({ snapshot, data, positions, caption }: {
  snapshot: PortfolioRiskSnapshot; data: RiskDataset; positions: readonly RiskPosition[]; caption: string;
}) {
  return <DataTable caption={caption} rows={positions} rowKey={row => row.holding.assetId} columns={[
    { header: 'PSX holding', cell: row => <Link className="text-link" to={riskPath('allocation', snapshot.portfolio.id, { view: 'table', holding: row.holding.assetId })}>
      {row.holding.symbol} · {row.holding.name}
    </Link> },
    { header: 'Sector', cell: row => sectorName(data, row.sectorId) },
    { header: 'Units', cell: row => quantity(row.holding.quantity), numeric: true },
    { header: 'Sample value', cell: row => isPricedPosition(row) ? currencyValue(row.holding.valuePkr, snapshot) : <Badge tone="warning">Unpriced</Badge>, numeric: true },
    { header: 'Share of priced value', cell: row => percent(isPricedPosition(row) ? row.pricedWeight : null), numeric: true },
  ]}/>;
}

export function AllocationView({ snapshot, data, view, holdingId, onView }: {
  snapshot: PortfolioRiskSnapshot; data: RiskDataset; view: string; holdingId: string; onView: (value: string) => void;
}) {
  const priced = snapshot.positions.filter(isPricedPosition)
    .map(({ holding }) => ({ label: holding.symbol, value: holding.valuePkr }));
  const inspected = snapshot.positions.find(row => row.holding.assetId === holdingId);
  const marketExample = data.marketExample?.assetId === inspected?.holding.assetId ? data.marketExample : null;
  return <>
    <Panel title="Asset allocation" subtitle="Shares use priced sample equity value as the denominator." action={<div className="risk-inline" role="group" aria-label="Allocation display">
      <button type="button" className="button button-secondary" aria-pressed={view === 'chart'} onClick={() => onView('chart')}>Chart</button>
      <button type="button" className="button button-secondary" aria-pressed={view === 'table'} onClick={() => onView('table')}>Table</button>
    </div>}>
      {view === 'table'
        ? <PositionTable snapshot={snapshot} data={data} positions={snapshot.positions} caption="Allocation by PSX holding"/>
        : priced.length ? <div className="risk-body"><AllocationValueChart entries={priced} currency={snapshot.portfolio.baseCurrency} label="Sample asset allocation by priced value" animate={false}/></div>
          : <ResourceState kind="empty" message="No priced holdings are available for the chart."/>}
    </Panel>
    {holdingId && (inspected ? <Panel title={`Holding details · PSX:${inspected.holding.symbol}`} subtitle={inspected.holding.name}>
      <div className="risk-body">
        <dl className="risk-facts">
          <div><dt>Sample closing price</dt><dd>{currencyValue(inspected.quote?.price ?? null, snapshot)}</dd></div>
          <div><dt>Quote time</dt><dd>{inspected.quote ? <Timestamp value={inspected.quote.asOf}/> : 'Unavailable'}</dd></div>
          <div><dt>Price source</dt><dd>{inspected.quote?.source ?? 'Unavailable'}</dd></div>
          <div><dt>Sector</dt><dd>{sectorName(data, inspected.sectorId)}</dd></div>
        </dl>
        <TextLink to={riskPath('exposure', snapshot.portfolio.id, { asset: inspected.holding.assetId })}>Inspect asset exposure</TextLink>
        {marketExample && <p>
          <TextLink to={marketExample.href}>Open {inspected.holding.symbol} sample market history</TextLink>
          {' '}· Separate price-history example through <Timestamp value={marketExample.asOf}/>
        </p>}
      </div>
    </Panel> : <ResourceState kind="empty" message="This holding is unavailable in the selected sample portfolio."/>)}
    <Panel title="Sector allocation" subtitle="Sectors follow the M7 sample asset taxonomy.">
      <SectorTable data={data} snapshot={snapshot} sectorId=""/>
    </Panel>
  </>;
}

function SectorTable({ data, snapshot, comparison, sectorId }: {
  data: RiskDataset; snapshot: PortfolioRiskSnapshot; comparison?: PortfolioRiskSnapshot | undefined; sectorId: string;
}) {
  const ids = new Set([...snapshot.positions, ...(comparison?.positions ?? [])].map(row => row.sectorId));
  if (sectorId) {
    for (const id of ids) if (id !== sectorId) ids.delete(id);
  }
  if (!ids.size) return <ResourceState kind="empty" message="No sector exposure matches the selected filters."/>;
  function display(portfolio: PortfolioRiskSnapshot, id: string | null) {
    if (!portfolio.positions.some(position => position.sectorId === id)) return 'No holdings';
    const row = portfolio.sectors.find(sector => sector.sectorId === id);
    return row?.pricedValue == null ? 'Unavailable' : `${currencyValue(row.pricedValue, portfolio)} · ${percent(row.pricedWeight)} priced share`;
  }
  return <DataTable caption={comparison ? 'Sector exposure comparison' : 'Sector exposure by priced value'}
    rows={[...ids].map(id => ({ id }))} rowKey={row => row.id ?? 'unclassified'} columns={[
      { header: 'Sector', cell: row => row.id
        ? <Link className="text-link" to={riskPath('exposure', snapshot.portfolio.id, { sector: row.id, ...(comparison && { compare: comparison.portfolio.id }) })}>{sectorName(data, row.id)}</Link>
        : sectorName(data, row.id) },
      { header: snapshot.portfolio.name, cell: row => display(snapshot, row.id), numeric: true },
      ...(comparison ? [{ header: comparison.portfolio.name, cell: (row: { id: string | null }) => display(comparison, row.id), numeric: true }] : []),
    ]}/>;
}

export function ConcentrationView({ snapshot, data }: { snapshot: PortfolioRiskSnapshot; data: RiskDataset }) {
  const positions = snapshot.positions.filter(row => isPricedPosition(row) && row.pricedWeight !== null)
    .sort((left, right) => (right.pricedWeight ?? 0) - (left.pricedWeight ?? 0));
  const largest = snapshot.indicators.find(indicator => indicator.id === 'single-holding');
  const complete = snapshot.positions.length > 0 && pricedCoverage(snapshot.positions) === snapshot.positions.length;
  const largestSector = complete && snapshot.positions.every(row => row.sectorId !== null)
    ? [...snapshot.sectors].sort((a, b) => (b.pricedWeight ?? 0) - (a.pricedWeight ?? 0))[0] : undefined;
  return <>
    {!complete && <Notice tone="info">Insufficient pricing coverage for whole-portfolio concentration. The table ranks only the valued holdings.</Notice>}
    <div className="risk-metrics">
      <FinancialMetric label="Largest holding share" value={largest?.value ?? null} detail="Largest single holding’s share of the full portfolio when fully priced."/>
      <FinancialMetric label="Largest sector share" value={largestSector ? percent(largestSector.pricedWeight) : null}
        detail={largestSector ? `${sectorName(data, largestSector.sectorId)} · Combined weight of its holdings` : 'Requires complete pricing and sector coverage'}/>
    </div>
    <Panel title="Largest priced holdings" subtitle={`Ranked by share of priced value · ${formatEventTime(snapshot.portfolio.holdingsAsOf)}`}>
      {positions.length ? <PositionTable snapshot={snapshot} data={data} positions={positions} caption="Holdings ranked by priced share"/>
        : <ResourceState kind="empty" message="No priced holdings can be ranked."/>}
    </Panel>
    <Panel title="Sector concentration" subtitle="These descriptive shares use the priced portion of the selected portfolio.">
      <SectorTable data={data} snapshot={snapshot} sectorId=""/>
    </Panel>
  </>;
}

export function VolatilityView({ window }: { window: VolatilityWindow | undefined }) {
  if (!window) return <ResourceState kind="empty" message="This historical window is unavailable for the selected portfolio."/>;
  return <>
    <div className="risk-metrics">
      <FinancialMetric label="Latest simulated daily volatility" value={percent(window.latestValue)}
        detail="Last point of the displayed series"/>
      <FinancialMetric label="Return observations" value={`${window.availableReturns} of ${window.expectedReturns}`}
        detail={window.returnBasis}/>
      <FinancialMetric label="Window end (PKT)" value={window.through} detail={`Window starts ${window.from}`}/>
    </div>
    <Panel title="Simulated volatility history" subtitle="The selector changes the trading dates shown in the same preset series.">
      {window.points.length ? <div className="risk-body">
        <div className="risk-history-chart"><Line role="img" aria-label={`Simulated portfolio volatility for ${window.label}`} data={{
          labels: window.points.map(point => point.date),
          datasets: [{ label: 'Simulated daily volatility', data: window.points.map(point => point.volatility), borderColor: '#177b69',
            backgroundColor: '#177b691a', tension: 0.2, fill: true, pointRadius: 3 }],
        }} options={{ responsive: true, maintainAspectRatio: false, animation: false, plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: item => percent(item.parsed.y ?? null) } },
        }, scales: {
          x: { ticks: { maxTicksLimit: 4, autoSkipPadding: 12, maxRotation: 0 } },
          y: { beginAtZero: true, ticks: { callback: value => percent(Number(value)) } },
        } }}/></div>
        <details className="risk-details"><summary>View volatility data table</summary>
          <DataTable caption="Simulated daily volatility observations" rows={window.points} rowKey={point => point.date} columns={[
            { header: 'Trading date (PKT)', cell: point => point.date },
            { header: 'Simulated volatility', cell: point => percent(point.volatility), numeric: true },
          ]}/>
        </details>
      </div> : <ResourceState kind="empty" message="Insufficient historical returns for this window. A consistent set of portfolio closing values is needed."/>}
    </Panel>
  </>;
}

export function ExposureView({ data, snapshot, comparison, filters }: {
  data: RiskDataset; snapshot: PortfolioRiskSnapshot; comparison: PortfolioRiskSnapshot | undefined;
  filters: { assetId: string; sectorId: string; eventId: string };
}) {
  const positions = filterRiskPositions(snapshot.positions, filters.assetId, filters.sectorId);
  const events = eventExposures(snapshot, data.relevance.analyses, positions, filters.eventId);
  return <>
    <Panel title="Asset exposure" subtitle={`Holdings as of ${formatEventTime(snapshot.portfolio.holdingsAsOf)} · ${snapshot.portfolio.baseCurrency}`}>
      {positions.length ? <PositionTable snapshot={snapshot} data={data} positions={positions} caption="Asset exposure from the selected portfolio"/>
        : <ResourceState kind="empty" message="No holdings match these asset and sector filters."/>}
    </Panel>
    <Panel title={comparison ? 'Compare sector exposure' : 'Sector exposure'}
      subtitle="Each portfolio column uses that portfolio’s priced holdings as its denominator.">
      {comparison && <div className="risk-body">
        <p>{snapshot.portfolio.name} · {pricedCoverage(snapshot.positions)} of {snapshot.positions.length} priced · <Timestamp value={snapshot.portfolio.holdingsAsOf}/></p>
        <p>{comparison.portfolio.name} · {pricedCoverage(comparison.positions)} of {comparison.positions.length} priced · <Timestamp value={comparison.portfolio.holdingsAsOf}/>{comparison.portfolio.freshness === 'stale' && ' · Stale snapshot'}</p>
      </div>}
      <SectorTable data={data} snapshot={snapshot} comparison={comparison} sectorId={filters.sectorId}/>
    </Panel>
    <Panel title="M7 event exposure" subtitle="Direct and indirect asset links indicate possible exposure channels.">
      {events.length ? <ul className="risk-cards">{events.map(({ event, matches }) => <li key={event.id}>
        <div className="risk-inline"><h3><Link className="text-link" to={eventDetailsPath(event.id)}>{event.title}</Link></h3>
          <TextLink to={`/relevance/portfolio?${new URLSearchParams({ portfolio: snapshot.portfolio.id, event: event.id })}`}>Open M7 portfolio evidence</TextLink>
        </div>
        <ul className="risk-inline risk-matches" aria-label="Matched PSX holdings">{matches.map(({ holding, mapping }) => <li key={holding.assetId}>
          <Link className="text-link" to={`/relevance/assets?${new URLSearchParams({ event: event.id, asset: holding.assetId })}`}>{holding.symbol} · {mapping.relationship}</Link>
        </li>)}</ul>
        <EventEvidenceItems dataset={data.relevance.evidence} evidence={event.evidence} compact/>
      </li>)}</ul> : <ResourceState kind="empty" message="No supported M7 event exposures match the selected filters."/>}
    </Panel>
  </>;
}

export function IndicatorsView({ snapshot }: { snapshot: PortfolioRiskSnapshot }) {
  return <Panel title="Indicator definitions and inputs" subtitle="Snapshot characteristics describe available synthetic data. Simulated indicators illustrate possible analytical outputs.">
    <ul className="risk-cards">{snapshot.indicators.map(indicator => <li key={indicator.id}>
      <div className="risk-inline"><h3>{indicator.name}</h3><Badge tone={indicator.kind === 'Simulated indicator' ? 'demo' : 'neutral'}>{indicator.kind}</Badge></div>
      <strong className="risk-indicator-value">{indicator.value ?? 'Unavailable'}</strong>
      <p>{indicator.definition}</p>
      <dl className="risk-facts">
        <div><dt>Data dependencies</dt><dd>{indicator.dependency}</dd></div>
        <div><dt>Assessed</dt><dd><Timestamp value={indicator.assessedAt}/></dd></div>
      </dl>
      {indicator.confidence !== undefined && <div><ConfidenceIndicator confidence={indicator.confidence}/></div>}
    </li>)}</ul>
  </Panel>;
}
