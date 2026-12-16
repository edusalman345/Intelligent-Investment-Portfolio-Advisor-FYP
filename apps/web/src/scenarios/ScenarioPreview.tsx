import { useCallback, useRef, useState } from 'react';
import { Link, NavLink, useMatch, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { createEventFixtureAdapter } from '../events/fixtures';
import { fixtureDataAdapter } from '../foundation/data';
import { FilterBar, FinancialMetric, PageLayout, PortfolioSelector, PreviewIndicator, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';
import { createRiskFixtureAdapter } from '../risk/fixtures';
import { ownedRiskSnapshots, type PortfolioRiskSnapshot } from '../risk/model';
import { Field, Panel, TextLink } from '../ui';
import { createScenarioAdapter } from './fixtures';
import type { ScenarioAdapter, ScenarioAssumption, ScenarioResult } from './model';
import { Baseline, Builder, Exposure, HistoryList, ResultDetails, scenarioPath } from './ScenarioViews';
import './scenarios.css';

const tabs = [
  { id: '', label: 'Overview', title: 'Scenario Lab Overview', description: 'Review your sample baseline and reopen hypothetical scenarios.' },
  { id: 'builder', label: 'What-if', title: 'What-if Scenario Builder', description: 'Enter assumptions for your selected sample portfolio.' },
  { id: 'stress', label: 'Stress', title: 'Portfolio Stress Scenarios', description: 'Inspect assumed market and sector shocks and the holdings they affect.' },
  { id: 'asset', label: 'Asset changes', title: 'Asset Change Scenarios', description: 'Set a hypothetical percentage change or PKR target price for a held PSX asset.' },
  { id: 'exposure', label: 'Exposure', title: 'Exposure Comparison', description: 'Compare baseline exposure with the fixture outcome for a saved scenario.' },
  { id: 'results', label: 'Results and history', title: 'Scenario Results and History', description: 'Inspect the original baseline, assumptions and recorded outcomes.' },
] as const;

export function ScenarioWorkspace({ adapter, ownerId }: { adapter: ScenarioAdapter; ownerId: string }) {
  const match = useMatch('/scenarios/:tab?');
  const tab = match ? tabs.find(item => item.id === (match.params.tab ?? '')) : undefined;
  const [params, updateParams] = useSearchParams();
  const navigate = useNavigate();
  const load = useCallback(() => adapter.load(ownerId), [adapter, ownerId]);
  const { data, loading, error, refresh } = useResource(load);
  const [local, setLocal] = useState<readonly ScenarioResult[]>([]);
  const next = useRef(1);
  const snapshots = data ? ownedRiskSnapshots(data, ownerId) : [];
  const selected = params.get('portfolio') ?? snapshots[0]?.portfolio.id;
  const baseline = snapshots.find(item => item.portfolio.id === selected);
  const entries = [...local, ...(data?.scenarios ?? [])].filter(item =>
    item.baseline.portfolio.ownerId === ownerId && item.baseline.portfolio.id === selected);
  const scenarioId = params.get('scenario');
  const result = scenarioId ? entries.find(item => item.id === scenarioId)
    : tab?.id === 'exposure' ? entries.find(item => item.status === 'completed') ?? entries[0] : entries[0];

  function run(baseline: PortfolioRiskSnapshot, name: string, assumptions: readonly ScenarioAssumption[]) {
    const id = 'session-' + next.current++;
    const request = { id, name, baseline, assumptions };
    const pending: ScenarioResult = { ...request, status: 'pending', generatedAt: null, source: 'IIPA preset scenario fixtures v1', warning: null, outcome: null };
    setLocal(items => [pending, ...items]);
    void navigate(scenarioPath('results', baseline.portfolio.id, id));
    const complete = (item: ScenarioResult) => setLocal(items => items.map(row => row.id === id ? item : row));
    void adapter.simulate(ownerId, request).then(item => {
      if (item.id !== id || item.baseline.portfolio.ownerId !== ownerId || item.baseline.portfolio.id !== baseline.portfolio.id) {
        throw new Error('Scenario scope changed.');
      }
      complete(item);
    }).catch(() => complete({ ...pending, status: 'failed', warning: 'Scenario result could not be loaded.' }));
  }

  return <PageLayout eyebrow="SCENARIO ANALYSIS" title={tab?.title ?? 'Scenario page unavailable'}
    description={tab?.description ?? 'Choose a Scenario Lab section.'} action={<PreviewIndicator/>}>
    <div className="scenario-workspace">
      <nav className="scenario-tabs" aria-label="Scenario Lab sections">
        {tabs.map(item => <NavLink key={item.id} end to={{ pathname: '/scenarios' + (item.id ? '/' + item.id : ''), search: params.toString() }}>{item.label}</NavLink>)}
      </nav>
      {!tab ? <ResourceState kind="empty" message="This Scenario Lab section is unavailable."/>
        : loading ? <ResourceState kind="loading" message="Loading Scenario Lab"/>
          : error ? <ResourceState kind="error" message="Scenario data could not be loaded." onRetry={refresh}/>
            : data && (!snapshots.length ? <ResourceState kind="empty" message="No sample portfolios are available for this session."/> : <>
              <FilterBar label="Scenario selection">
                <PortfolioSelector label="Owned sample portfolio" options={snapshots.map(({ portfolio }) => ({ id: portfolio.id, label: portfolio.name }))}
                  value={baseline?.portfolio.id ?? ''} onChange={portfolio => updateParams({ portfolio })}/>
                {(tab.id === 'results' || tab.id === 'exposure') && baseline && <Field label="Saved scenario">
                  <select value={result?.id ?? ''} onChange={event => updateParams({ portfolio: baseline.portfolio.id, scenario: event.target.value })}>
                    {!result && <option value="" disabled>Choose a scenario</option>}
                    {entries.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
                  </select>
                </Field>}
              </FilterBar>
              {!baseline ? <ResourceState kind="empty" message="This sample portfolio is unavailable in your session."/> : <>
                <Baseline baseline={(tab.id === 'results' || tab.id === 'exposure') && result ? result.baseline : baseline}/>
                {tab.id === '' && <>
                  <div className="scenario-grid"><FinancialMetric label="Baseline priced value" value={baseline.pricedValue} currency="PKR"/>
                    <FinancialMetric label="Saved scenarios" value={String(entries.length)} detail="Hypothetical fixture and session records"/></div>
                  <Panel title="Start a scenario" action={<TextLink to={scenarioPath('builder', baseline.portfolio.id)}>Open the builder</TextLink>}>
                    <div className="scenario-body"><p>Review assumed changes and inspect results when a matching fixture is available.</p></div>
                  </Panel>
                  <HistoryList entries={entries} baseline={baseline}/>
                </>}
                {(tab.id === 'builder' || tab.id === 'stress' || tab.id === 'asset') &&
                  <Builder key={baseline.portfolio.id + tab.id} data={data} baseline={baseline} mode={tab.id} run={(name, assumptions) => run(baseline, name, assumptions)}/>}
                {(tab.id === 'results' || tab.id === 'exposure') && (!result
                  ? <ResourceState kind="empty" message="This scenario is unavailable for the selected sample portfolio."/>
                  : tab.id === 'results' ? <ResultDetails result={result} data={data}
                    rerun={() => run(result.baseline, result.name + ' (rerun)', result.assumptions)}/> : <Exposure key={result.id} result={result} data={data}/>)}
                {tab.id === 'results' && <HistoryList entries={entries} baseline={baseline}/>}
                <nav aria-label="Related modules" className="scenario-inline">
                  <TextLink to="/portfolios">Open M2 Portfolios</TextLink>
                  <TextLink to={'/risk/exposure?' + new URLSearchParams({ portfolio: baseline.portfolio.id })}>Open M8 Risk Analysis</TextLink>
                  <Link className="text-link" to="/modules">Back to Modules</Link>
                </nav>
              </>}
            </>)}
    </div>
  </PageLayout>;
}

export default function ScenarioPreview() {
  const { session } = useAuth();
  const [adapter] = useState(() => createScenarioAdapter(createRiskFixtureAdapter(createRelevanceFixtureAdapter(
    createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())),
  ), fixtureDataAdapter)));
  return session.user ? <ScenarioWorkspace key={session.user.id} ownerId={session.user.id} adapter={adapter}/> : null;
}
