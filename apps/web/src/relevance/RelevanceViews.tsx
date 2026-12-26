import { Link } from 'react-router-dom';
import { EventEvidenceItems } from '../events/EventDetail';
import { eventDetailsPath, eventStatusLabels, formatEventTime } from '../events/model';
import { money } from '../format';
import { ConfidenceIndicator, DataTable, FinancialMetric, ResourceState, StatusIndicator } from '../foundation/Primitives';
import { Badge, Notice, Panel, TextLink } from '../ui';
import {
  formatRelevancePercent, matchHoldings,
  type AssetEventMapping, type EventRelevance, type HistoricalComparison, type PortfolioRelevanceScore,
  type PreviewPortfolio, type RelevanceDataset, type SectorImpact,
} from './model';

function asOf(value: string | null) {
  return value ? <time dateTime={value}>{formatEventTime(value)}</time> : 'Unavailable';
}

function assetLabel(data: RelevanceDataset, id: string | null) {
  const asset = data.evidence.assets.find(item => item.id === id);
  return asset ? `PSX:${asset.symbol} · ${asset.name}` : 'PSX issuer unavailable';
}

export function EventContext({ analysis }: { analysis: EventRelevance }) {
  const { event } = analysis;
  return <section className="relevance-context" aria-labelledby="relevance-event">
    <div>
      <p className="relevance-caption">Selected M6 event</p>
      <h2 id="relevance-event">{event.title}</h2>
      <p>{event.summary}</p>
    </div>
    <div className="relevance-context-meta">
      <Badge tone={event.status === 'identified' ? 'neutral' : 'warning'}>{eventStatusLabels[event.status]}</Badge>
      <TextLink to={eventDetailsPath(event.id)}>Open M6 event record</TextLink>
    </div>
  </section>;
}

export function MappingView({ data, analysis, mappings }: {
  data: RelevanceDataset; analysis: EventRelevance; mappings: readonly AssetEventMapping[];
}) {
  return <Panel title="Event-to-issuer relationships" subtitle="Direct and indirect links describe possible exposure channels.">
    {mappings.length ? <ul className="relevance-cards">
      {mappings.map(mapping => {
        const entity = data.evidence.entities.find(item => item.id === mapping.entityId);
        return <li key={mapping.id}>
          <div className="relevance-item-heading">
            <h3>{mapping.assetId ? assetLabel(data, mapping.assetId) : entity?.name ?? 'PSX issuer unavailable'}</h3>
            <Badge tone={mapping.relationship === 'Uncertain' || mapping.relationship === 'Unresolved' ? 'warning' : 'neutral'}>
              {mapping.relationship}
            </Badge>
            <ConfidenceIndicator confidence={mapping.confidence}/>
            <Badge>Synthetic link score {formatRelevancePercent(mapping.score)}</Badge>
          </div>
          <p>{mapping.rationale}</p>
          {mapping.direction && <p><strong>{mapping.direction.label}</strong> · {mapping.direction.measure}</p>}
          <EventEvidenceItems dataset={data.evidence} evidence={mapping.evidence} compact/>
        </li>;
      })}
    </ul> : <ResourceState kind="empty" message={analysis.mappings.length
      ? 'No asset mappings match these filters.' : 'Insufficient evidence to map this event to a PSX issuer.'}/>}
  </Panel>;
}

export function PortfolioView({ data, analysis, portfolio, score }: {
  data: RelevanceDataset; analysis: EventRelevance; portfolio: PreviewPortfolio | undefined;
  score: PortfolioRelevanceScore | undefined;
}) {
  if (!portfolio) return <ResourceState kind="empty" message="This sample portfolio is unavailable in your session."/>;
  const matched = matchHoldings(portfolio, analysis.mappings);
  const valued = portfolio.holdings.filter(holding => holding.valuePkr !== null).length;

  return <>
    {portfolio.freshness === 'stale' && <Notice tone="info">
      <StatusIndicator status="stale"/> This sample holdings snapshot predates the event records. Exposure may have changed.
    </Notice>}
    <div className="relevance-metrics">
      <FinancialMetric label="Synthetic portfolio relevance" value={formatRelevancePercent(score?.score ?? null)} detail={portfolio.name}/>
      <FinancialMetric label="Matched holdings" value={`${matched.length} of ${portfolio.holdings.length}`} detail="Direct or indirect asset links"/>
      <FinancialMetric label="Valuation coverage" value={`${valued} of ${portfolio.holdings.length}`} detail="Holdings with a sample PKR value"/>
      <FinancialMetric label="M6 general significance" value={analysis.event.significance.level} detail="Assessment of the event across the market"/>
    </div>
    <Panel title="Matched portfolio exposure" subtitle={portfolio.name} action={<Badge tone="demo">PKR sample portfolio</Badge>}>
      <div className="relevance-panel-body">
        <p>Holdings snapshot as of {asOf(portfolio.holdingsAsOf)}. Portfolio relevance depends on this account’s sample holdings.</p>
        {matched.length ? <DataTable caption="Matched PSX holdings" rows={matched} rowKey={row => row.holding.assetId} columns={[
          { header: 'Holding', cell: row => assetLabel(data, row.holding.assetId) },
          { header: 'Relationship', cell: row => <Badge>{row.mapping.relationship}</Badge> },
          { header: 'Units', cell: row => row.holding.quantity, numeric: true },
          { header: 'Sample value (PKR)', cell: row => row.holding.valuePkr === null ? 'Unavailable' : money(row.holding.valuePkr, 'PKR'), numeric: true },
          { header: 'Portfolio weight', cell: row => formatRelevancePercent(row.holding.weight), numeric: true },
        ]}/> : <ResourceState kind="empty" message={analysis.mappings.some(mapping => mapping.relationship === 'Direct' || mapping.relationship === 'Indirect')
          ? 'No holdings match the supported asset mappings.' : 'Insufficient evidence to match any holdings.'}/>}
        {matched.some(row => row.holding.weight === null) && <p className="muted">Portfolio weight is unavailable where valuation coverage is incomplete.</p>}
        <EventEvidenceItems dataset={data.evidence} evidence={analysis.event.evidence}/>
      </div>
    </Panel>
  </>;
}

export function SectorView({ data, analysis, impacts }: {
  data: RelevanceDataset; analysis: EventRelevance; impacts: readonly SectorImpact[];
}) {
  return <Panel title="Sector impact hypotheses" subtitle="Each direction applies to the named measure under the sample evidence.">
    {impacts.length ? <ul className="relevance-cards">
      {impacts.map(impact => {
        const sector = data.sectors.find(item => item.id === impact.sectorId);
        return <li key={impact.sectorId}>
          <div className="relevance-item-heading">
            <h3>{sector?.name ?? 'Sector unavailable'}</h3>
            <Badge tone={impact.direction === 'Undetermined' ? 'warning' : 'neutral'}>{impact.direction}</Badge>
            <ConfidenceIndicator confidence={impact.confidence}/>
          </div>
          <p><strong>{impact.measure}.</strong> {impact.rationale}</p>
          {Boolean(sector?.assetIds.length) && <ul className="relevance-constituents" aria-label="Sample sector constituents">
            {sector?.assetIds.map(id => <li key={id}><Badge>{assetLabel(data, id)}</Badge></li>)}
          </ul>}
          <EventEvidenceItems dataset={data.evidence} evidence={impact.evidence} compact/>
        </li>;
      })}
    </ul> : <ResourceState kind="empty" message={analysis.impacts.length
      ? 'No sector assessments match these filters.' : 'Insufficient evidence for a sector impact assessment.'}/>}
  </Panel>;
}

export function HistoryView({ data, analysis, comparison }: {
  data: RelevanceDataset; analysis: EventRelevance; comparison: HistoricalComparison | undefined;
}) {
  const previous = data.evidence.events.find(event => event.id === comparison?.eventId);
  return <Panel title="Historical comparison" subtitle="Comparable events provide context. Future outcomes can differ.">
    {comparison && previous ? <div className="relevance-panel-body">
      <div className="relevance-comparison">
        <div><p className="relevance-caption">Selected event</p><h3>{analysis.event.title}</h3><p>{asOf(analysis.event.occurredAt)}</p></div>
        <div><p className="relevance-caption">Earlier event</p><h3><Link className="text-link" to={eventDetailsPath(previous.id)}>{previous.title}</Link></h3>
          <p>{asOf(previous.occurredAt)}</p></div>
      </div>
      <dl className="relevance-facts">
        <div><dt>Synthetic similarity</dt><dd>{formatRelevancePercent(comparison.similarity)}</dd></div>
        <div><dt>Shared context</dt><dd>{comparison.rationale}</dd></div>
        <div><dt>Historical observations</dt><dd>{comparison.observation}</dd></div>
        <div><dt>Evidence limits</dt><dd>{comparison.limitation}</dd></div>
      </dl>
      <h3>Earlier event evidence</h3>
      <EventEvidenceItems dataset={data.evidence} evidence={previous.evidence}/>
      <h3>Selected event evidence</h3>
      <EventEvidenceItems dataset={data.evidence} evidence={analysis.event.evidence}/>
    </div> : <ResourceState kind="empty" message={analysis.comparisons.length
      ? 'The selected comparison is unavailable for this event.' : 'Insufficient historical evidence for a comparable earlier event.'}/>}
  </Panel>;
}

export function ScoreView({ data, portfolio, score }: {
  data: RelevanceDataset; portfolio: PreviewPortfolio | undefined; score: PortfolioRelevanceScore | undefined;
}) {
  if (!portfolio) return <ResourceState kind="empty" message="This sample portfolio is unavailable in your session."/>;

  return <>
    <div className="relevance-metrics">
      <FinancialMetric label="Synthetic relevance score" value={formatRelevancePercent(score?.score ?? null)}
        detail={portfolio.name}/>
      <FinancialMetric label="Score version" value={score?.version ?? null} detail={<>Assessed {asOf(score?.assessedAt ?? null)}</>}/>
      <FinancialMetric label="Assessment confidence" value={formatRelevancePercent(score?.confidence ?? null)}
        detail={portfolio.freshness === 'stale' ? <StatusIndicator status="stale"/> : 'Illustrative estimate'}/>
    </div>
    <Panel title="Score factors" subtitle="Illustrative inputs and score values are supplied by the preview fixture.">
      {score ? <div className="relevance-panel-body">
        {score.score === null && <Notice tone="info">Insufficient evidence to produce a sample relevance score.</Notice>}
        <div className="relevance-factors">
          {score.factors.map((factor, index) => <details key={factor.name} open={index === 0 ? true : undefined}>
            <summary>{factor.name} <Badge tone={factor.assessment === null ? 'warning' : 'neutral'}>
              {factor.assessment === null ? 'Missing input' : 'Input available'}
            </Badge></summary>
            <div>
              <p>{factor.assessment ?? 'This input is unavailable for the selected event and portfolio.'}</p>
              {factor.evidence.length > 0 && <EventEvidenceItems dataset={data.evidence} evidence={factor.evidence} compact/>}
            </div>
          </details>)}
        </div>
      </div> : <ResourceState kind="empty" message="Insufficient evidence for a sample score on this event and portfolio."/>}
    </Panel>
  </>;
}
