import { useState } from 'react';
import { BarElement, Chart as ChartJS } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import '../charts';
import { money, quantity } from '../format';
import { DataTable, FinancialMetric, ResourceState, StatusIndicator } from '../foundation/Primitives';
import { ModelRunTime } from '../foundation/ModelRunDetails';
import { formatRelevancePercent } from '../relevance/model';
import { eventExposures, isPricedPosition, pricedCoverage, type PortfolioRiskSnapshot } from '../risk/model';
import { Badge, Field, Notice, Panel, TextLink } from '../ui';
import { scenarioPresets } from './fixtures';
import { affectedPositions, pricingWarning, validateAssumptions, type ScenarioDataset, type ScenarioAssumption, type ScenarioResult } from './model';

ChartJS.register(BarElement);

export function scenarioPath(tab: string, portfolio: string, scenario?: string) {
  return '/scenarios' + (tab ? '/' + tab : '') + '?' + new URLSearchParams({ portfolio, ...(scenario ? { scenario } : {}) });
}

function moneyPkr(value: string | null | undefined) {
  return value == null ? 'Unavailable' : money(value, 'PKR');
}

function sectorLabel(data: ScenarioDataset, id: string | null) {
  return data.taxonomy.find(item => item.id === id)?.name ?? 'Unclassified';
}

export function Baseline({ baseline }: { baseline: PortfolioRiskSnapshot }) {
  const warning = pricingWarning(baseline);
  return <>
    <section className="scenario-baseline" aria-label="Baseline summary">
      <div><h2>{baseline.portfolio.name}</h2><p>{baseline.source} · <ModelRunTime value={baseline.portfolio.holdingsAsOf}/></p></div>
      <div className="scenario-inline">
        <Badge>PKR</Badge>
        <Badge>{pricedCoverage(baseline.positions)} of {baseline.positions.length} priced</Badge>
        {baseline.portfolio.freshness === 'stale' && <StatusIndicator status="stale"/>}
      </div>
    </section>
    {warning && <Notice tone="info">{warning}</Notice>}
  </>;
}

export function Holdings({ baseline, data }: { baseline: PortfolioRiskSnapshot; data: ScenarioDataset }) {
  return <DataTable caption="Baseline sample holdings" rows={baseline.positions} rowKey={row => row.holding.assetId} columns={[
    { header: 'PSX asset', cell: row => row.holding.symbol },
    { header: 'Sector', cell: row => sectorLabel(data, row.sectorId) },
    { header: 'Units', cell: row => quantity(row.holding.quantity), numeric: true },
    { header: 'Sample price', cell: row => moneyPkr(row.quote?.price), numeric: true },
    { header: 'Sample value', cell: row => isPricedPosition(row) ? moneyPkr(row.holding.valuePkr) : <Badge tone="warning">Unpriced</Badge>, numeric: true },
  ]}/>;
}

function AssumptionTable({ assumptions, baseline, data }: {
  assumptions: readonly ScenarioAssumption[]; baseline: PortfolioRiskSnapshot; data: ScenarioDataset;
}) {
  return <DataTable caption="Hypothetical assumptions" rows={assumptions} rowKey={row => row.scope + ':' + row.target} columns={[
    { header: 'Scope', cell: row => row.scope === 'market' ? 'Market' : row.scope === 'sector' ? 'Sector' : 'Asset' },
    { header: 'Target', cell: row => row.scope === 'market' ? 'Sample portfolio' : row.scope === 'sector' ? sectorLabel(data, row.target) : row.target },
    { header: 'Assumed change', cell: row => row.unit === 'price' ? moneyPkr(row.value) + ' target price' : row.value + '%' },
    { header: 'Affected holdings', cell: row => affectedPositions(baseline, row).map(item => item.holding.symbol).join(', ') || 'Unavailable' },
  ]}/>;
}

export function ScenarioStatus({ status }: { status: ScenarioResult['status'] }) {
  return <StatusIndicator status={status}/>;
}

export function HistoryList({ entries, baseline }: { entries: readonly ScenarioResult[]; baseline: PortfolioRiskSnapshot }) {
  return <Panel title="Saved scenarios" subtitle="Fixture records and runs from the current preview session.">
    {entries.length ? <DataTable caption="Scenario history" rows={entries} rowKey={row => row.id} columns={[
      { header: 'Scenario', cell: row => <Link className="text-link" to={scenarioPath('results', baseline.portfolio.id, row.id)}>{row.name}</Link> },
      { header: 'Status', cell: row => <ScenarioStatus status={row.status}/> },
      { header: 'Generated', cell: row => <ModelRunTime value={row.generatedAt}/> },
    ]}/> : <ResourceState kind="empty" message="No scenarios are available for this sample portfolio."/>}
  </Panel>;
}

type Draft = { id: number; assumption: ScenarioAssumption };
const blank: ScenarioAssumption = { scope: 'market', target: '', unit: 'percent', value: '' };

export function Builder({ data, baseline, mode, run }: {
  data: ScenarioDataset; baseline: PortfolioRiskSnapshot; mode: 'builder' | 'stress' | 'asset';
  run: (name: string, assumptions: readonly ScenarioAssumption[]) => void;
}) {
  const [rows, setRows] = useState<readonly Draft[]>([]);
  const [nextId, setNextId] = useState(1);
  const [name, setName] = useState('');
  const [preview, setPreview] = useState(false);
  const [checked, setChecked] = useState(false);
  const canUseEnergy = affectedPositions(baseline, scenarioPresets.energy).length > 0;
  const canUsePso = affectedPositions(baseline, scenarioPresets.pso).length > 0;
  const initial = mode === 'stress' && canUseEnergy ? scenarioPresets.energy
    : mode === 'asset' ? canUsePso ? scenarioPresets.pso : { ...blank, scope: 'asset' as const } : blank;
  const [drafts, setDrafts] = useState<readonly Draft[]>([{ id: 0, assumption: initial }]);
  const assumptions = drafts.map(row => row.assumption);
  const errors = validateAssumptions(baseline, assumptions);
  const sectors = data.taxonomy.filter(sector => baseline.positions.some(row => row.sectorId === sector.id));

  function change(id: number, patch: Partial<ScenarioAssumption>) {
    setDrafts(old => old.map(row => row.id === id ? { ...row, assumption: { ...row.assumption, ...patch } } : row));
    setPreview(false);
  }

  function preset(assumption: ScenarioAssumption, label: string) {
    setDrafts([{ id: nextId, assumption }]);
    setNextId(nextId + 1);
    setName(label);
    setRows([]);
    setPreview(false);
  }

  return <>
    <Panel title="Baseline holdings" subtitle={moneyPkr(baseline.pricedValue) + ' priced equity value'}>
      <Holdings baseline={baseline} data={data}/>
    </Panel>
    <Panel title={mode === 'stress' ? 'Stress assumptions' : mode === 'asset' ? 'Asset price assumptions' : 'Edit hypothetical assumptions'}>
      <div className="scenario-body">
        <p>Use one assumption per affected holding. Percent changes range from −100 to +100. Asset target prices range from PKR 0 to PKR 100,000. Use up to two decimal places.</p>
        <div className="scenario-inline">
          {mode !== 'asset' && <button type="button" className="button button-secondary" onClick={() => preset(scenarioPresets.market, 'Market decline')}>Load market −5% example</button>}
          {mode !== 'asset' && canUseEnergy && <button type="button" className="button button-secondary" onClick={() => preset(scenarioPresets.energy, 'Energy stress')}>Load Energy −10% example</button>}
          {mode !== 'stress' && canUsePso && <button type="button" className="button button-secondary" onClick={() => preset(scenarioPresets.pso, 'PSO price change')}>Load PSO +5% example</button>}
        </div>
        <Field label="Scenario name"><input maxLength={60} value={name} onChange={event => setName(event.target.value)}/></Field>
        {drafts.map(({ id, assumption }, index) => <fieldset className="scenario-assumption" key={id}>
          <legend>Assumption {index + 1}</legend>
          <div className="scenario-grid">
            {mode !== 'asset' && <Field label="Scope"><select value={assumption.scope} onChange={event => change(id, {
              scope: event.target.value as ScenarioAssumption['scope'], target: '', unit: 'percent',
            })}><option value="market">Market</option><option value="sector">Sector</option>{mode !== 'stress' && <option value="asset">Asset</option>}</select></Field>}
            {assumption.scope !== 'market' && <Field label={assumption.scope === 'sector' ? 'Sector' : 'PSX asset'}>
              <select value={assumption.target} onChange={event => change(id, { target: event.target.value })}>
                <option value="">Choose a target</option>
                {assumption.scope === 'sector' ? sectors.map(item => <option key={item.id} value={item.id}>{item.name}</option>)
                  : baseline.positions.map(row => <option key={row.holding.assetId} value={row.holding.assetId}>
                    {row.holding.symbol}{row.quote ? '' : ' · unpriced'}
                  </option>)}
              </select>
            </Field>}
            {assumption.scope === 'asset' && <Field label="Input unit"><select value={assumption.unit}
              onChange={event => change(id, { unit: event.target.value as ScenarioAssumption['unit'], value: '' })}>
              <option value="percent">Percent change</option><option value="price">Target price (PKR)</option>
            </select></Field>}
            <Field label={assumption.unit === 'price' ? 'Target price (PKR)' : 'Percent change (%)'}>
              <input inputMode="decimal" maxLength={12} value={assumption.value} onChange={event => change(id, { value: event.target.value })}/>
            </Field>
          </div>
          <button type="button" className="button button-secondary" onClick={() => { setDrafts(old => old.filter(row => row.id !== id)); setPreview(false); }}>Remove assumption {index + 1}</button>
        </fieldset>)}
        {checked && errors.length > 0 && <Notice><ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul></Notice>}
        <div className="scenario-inline">
          <button type="button" className="button button-secondary" onClick={() => {
            setDrafts(old => [...old, { id: nextId, assumption: mode === 'asset' ? { ...blank, scope: 'asset' } : blank }]);
            setNextId(nextId + 1);
            setPreview(false);
          }}>Add assumption</button>
          <button type="button" className="button button-secondary" onClick={() => {
            setChecked(true); setRows(drafts); setPreview(errors.length === 0);
          }}>Preview assumptions</button>
        </div>
      </div>
    </Panel>
    {preview && <Panel title="Assumption preview" subtitle="These hypothetical inputs are checked against preset fixture results."
      action={<button type="button" className="button button-primary" onClick={() => run(name.trim() || 'Sample scenario', rows.map(row => row.assumption))}>Run scenario</button>}>
      <AssumptionTable assumptions={rows.map(row => row.assumption)} baseline={baseline} data={data}/>
      {mode === 'stress' && <div className="scenario-body"><p>Review the baseline exposures and affected holdings before running the stress example.</p>
        <SectorBaseline baseline={baseline} data={data}/>
      </div>}
    </Panel>}
  </>;
}

function SectorBaseline({ baseline, data }: { baseline: PortfolioRiskSnapshot; data: ScenarioDataset }) {
  return <DataTable caption="Baseline sector exposure" rows={baseline.sectors} rowKey={row => row.sectorId} columns={[
    { header: 'Sector', cell: row => sectorLabel(data, row.sectorId) },
    { header: 'Sample value', cell: row => moneyPkr(row.pricedValue), numeric: true },
    { header: 'Priced share', cell: row => formatRelevancePercent(row.pricedWeight), numeric: true },
  ]}/>;
}

export function ResultDetails({ result, data, rerun }: { result: ScenarioResult; data: ScenarioDataset; rerun: () => void }) {
  const { baseline } = result;
  const assets = new Set(result.assumptions.flatMap(assumption => affectedPositions(baseline, assumption).map(row => row.holding.assetId)));
  const energyEvent = eventExposures(baseline, data.relevance.analyses, baseline.positions.filter(row => assets.has(row.holding.assetId)), 'energy-briefing')[0];
  return <Panel title={result.name} subtitle="Hypothetical snapshot · simulated outcomes can differ from realized performance."
    action={<ScenarioStatus status={result.status}/>}>
    <div className="scenario-body">
      <p>{result.source} · Generated <ModelRunTime value={result.generatedAt}/></p>
      {result.status === 'pending' && <ResourceState kind="loading" message="Scenario simulation pending"/>}
      {result.warning && <Notice tone={result.status === 'failed' ? 'error' : 'info'}>{result.warning}</Notice>}
      <div className="scenario-grid">
        <FinancialMetric label="Baseline priced value" value={baseline.pricedValue} currency="PKR"/>
        <FinancialMetric label="Hypothetical priced value" value={result.outcome?.valuePkr ?? null} currency="PKR"/>
      </div>
      <AssumptionTable assumptions={result.assumptions} baseline={baseline} data={data}/>
      <div className="scenario-inline">
        {result.status !== 'pending' && <button type="button" className="button button-secondary" onClick={rerun}>Rerun saved assumptions</button>}
        {result.outcome && <TextLink to={scenarioPath('exposure', baseline.portfolio.id, result.id)}>Compare exposures</TextLink>}
        {energyEvent && <TextLink to={'/relevance/portfolio?' + new URLSearchParams({ portfolio: baseline.portfolio.id, event: energyEvent.event.id })}>Open related M7 event evidence</TextLink>}
      </div>
    </div>
  </Panel>;
}

export function Exposure({ result, data }: { result: ScenarioResult; data: ScenarioDataset }) {
  const [group, setGroup] = useState<'assets' | 'sectors'>('assets');
  const { baseline, outcome } = result;
  if (!outcome) return <ResourceState kind="empty" message="A completed scenario is required for an exposure comparison."/>;
  const rows = outcome[group].map(row => {
    const sector = baseline.sectors.find(item => item.sectorId === row.id);
    const asset = baseline.positions.find(item => item.holding.assetId === row.id);
    return { ...row, label: group === 'assets' ? row.id : sectorLabel(data, row.id),
      baselineValue: group === 'assets' ? asset?.holding.valuePkr : sector?.pricedValue,
      baselineShare: group === 'assets' ? asset?.pricedWeight : sector?.pricedWeight };
  });
  return <Panel title="Baseline and hypothetical exposure" subtitle="PKR priced value · shares use each snapshot's priced value."
    action={<div className="scenario-inline">
      <button type="button" className="button button-secondary" aria-pressed={group === 'assets'} onClick={() => setGroup('assets')}>Assets</button>
      <button type="button" className="button button-secondary" aria-pressed={group === 'sectors'} onClick={() => setGroup('sectors')}>Sectors</button>
    </div>}>
    <div className="scenario-body">
      <p>{result.name} · Baseline <ModelRunTime value={baseline.portfolio.holdingsAsOf}/> · {pricedCoverage(baseline.positions)} of {baseline.positions.length} priced</p>
      <div className="scenario-chart"><Bar role="img" aria-label={'Baseline and hypothetical ' + group + ' in PKR'} data={{
        labels: rows.map(row => row.label),
        datasets: [
          { label: 'Baseline', data: rows.map(row => row.baselineValue == null ? null : Number(row.baselineValue)), backgroundColor: '#7fa298' },
          { label: 'Hypothetical', data: rows.map(row => Number(row.valuePkr)), backgroundColor: '#176357' },
        ],
      }} options={{ animation: false, responsive: true, maintainAspectRatio: false, scales: {
        y: { beginAtZero: true, ticks: { callback: value => moneyPkr(String(value)) } },
      } }}/></div>
      <DataTable caption="Scenario exposure comparison" rows={rows} rowKey={row => row.id} columns={[
        { header: 'Exposure', cell: row => row.label },
        { header: 'Baseline PKR', cell: row => moneyPkr(row.baselineValue), numeric: true },
        { header: 'Hypothetical PKR', cell: row => moneyPkr(row.valuePkr), numeric: true },
        { header: 'Baseline share', cell: row => formatRelevancePercent(row.baselineShare ?? null), numeric: true },
        { header: 'Hypothetical share', cell: row => formatRelevancePercent(row.weight), numeric: true },
      ]}/>
    </div>
  </Panel>;
}
