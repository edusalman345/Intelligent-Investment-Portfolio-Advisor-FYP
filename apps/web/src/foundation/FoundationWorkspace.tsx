import { useCallback } from 'react';
import { useResource } from '../hooks';
import { Panel } from '../ui';
import type { FoundationDataAdapter } from './data';
import {
  AssetSelector, ConfidenceIndicator, EvidenceList, FilterBar, FinancialChart, FinancialMetric,
  PageLayout, PortfolioSelector, PreviewIndicator, ResourceState, StatusIndicator,
} from './Primitives';

const pakistanTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});

export function FoundationWorkspace({ adapter }: { adapter: FoundationDataAdapter }) {
  const load = useCallback(() => adapter.load(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  return <PageLayout eyebrow="FRONTEND FOUNDATION" title="Market and portfolio layout"
    description="Review example market and portfolio components in the IIPA workspace."
    action={data?.mode === 'synthetic' ? <PreviewIndicator/> : undefined}>
    {loading ? <ResourceState kind="loading"/> : error ? <ResourceState kind="error" message={error} onRetry={refresh}/>
      : !data ? <ResourceState kind="empty" message="No market context is available."/> : <>
        <Panel title="Market context" subtitle={`${data.market} · ${data.currency} · ${data.timeZone}`}>
          <FilterBar label="Sample context">
            <AssetSelector options={data.assets.map(asset => ({ id: asset.id, label: `${asset.symbol} · ${asset.name}` }))}
              value={data.assets[0]?.id ?? ''}/>
            <PortfolioSelector options={data.portfolios.map(portfolio => ({ id: portfolio.id, label: portfolio.name }))}
              value={data.portfolios[0]?.id ?? ''}/>
          </FilterBar>
        </Panel>
        {data.status === 'unavailable' ? <ResourceState kind="empty" message="Market observations are unavailable."/> : <>
          <div className="summary-grid grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.metrics.map(metric => <FinancialMetric key={metric.label} {...metric}/>)}
          </div>
          <FinancialChart bars={[...data.series]} currency={data.currency} title="Daily closing prices"/>
        </>}
        <Panel title="Evidence" subtitle={`As of ${pakistanTime.format(new Date(data.asOf))} PKT`}
          action={<><StatusIndicator status={data.status === 'ready' ? 'completed' : 'unavailable'}/><ConfidenceIndicator confidence={data.confidence}/></>}>
          <EvidenceList items={data.evidence.map(evidence => ({ ...evidence, asOf: evidence.publishedAt }))}/>
        </Panel>
      </>}
  </PageLayout>;
}
