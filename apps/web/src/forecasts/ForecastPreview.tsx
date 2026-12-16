import { useCallback, useState } from 'react';
import { NavLink, useMatch, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { fixtureDataAdapter } from '../foundation/data';
import { ModelRunParameters, ModelRunStatus, ModelRunTime } from '../foundation/ModelRunDetails';
import { AssetSelector, DataTable, FilterBar, PageLayout, PreviewIndicator, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { Field, Panel } from '../ui';
import { createForecastFixtureAdapter } from './fixtures';
import { EvaluationView, ForecastOverview, GenerationView, HistoryView, UncertaintyView, type Simulation } from './ForecastViews';
import { comparableForecastEvaluations, type ForecastAdapter, type ForecastDataset } from './model';
import './forecast.css';

const tabs = [
  { id: '', label: 'Overview', title: 'Forecasting Overview', description: 'Review PSX closing prices, available sample runs and the latest synthetic estimate.' },
  { id: 'history', label: 'History', title: 'Historical Trend Analysis', description: 'Inspect daily closes, study windows and missing observations.' },
  { id: 'generate', label: 'Generate', title: 'Forecast Generation', description: 'Simulate a forecast for a supported sample asset and horizon.' },
  { id: 'training', label: 'Training', title: 'Forecast Model Training', description: 'Inspect simulated administrator run records, versions and parameters.' },
  { id: 'evaluation', label: 'Evaluation', title: 'Forecast Evaluation', description: 'Compare simulated estimates with realized sample closes over documented holdouts.' },
  { id: 'uncertainty', label: 'Uncertainty', title: 'Uncertainty Reporting', description: 'Inspect estimate bounds and calibration availability.' },
] as const;

type Tab = (typeof tabs)[number];

function SelectField({ label, empty, options, value, change }: {
  label: string; empty?: string; options: readonly { id: string; label: string }[]; value: string; change: (value: string) => void;
}) {
  return <Field label={label}><select value={value} onChange={event => change(event.target.value)} disabled={!options.length}>
    {empty !== undefined && <option value="">{empty}</option>}
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></Field>;
}

function TrainingHistory({ adapter }: { adapter: ForecastAdapter }) {
  const load = useCallback(() => adapter.loadTraining(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  const [selected, setSelected] = useState('');
  if (loading) return <ResourceState kind="loading" message="Loading forecast training runs"/>;
  if (error) return <ResourceState kind="error" message="Forecast training runs could not be loaded." onRetry={refresh}/>;
  const run = data?.find(item => item.id === selected) ?? data?.[0];
  if (!run || !data) return <ResourceState kind="empty" message="No sample model training runs are available."/>;
  return <>
    <Panel title="Training run history" subtitle="Simulated records for administrators.">
      <DataTable caption="Forecast training run history" rows={data} rowKey={item => item.id} columns={[
        { header: 'Run', cell: item => item.id },
        { header: 'Model version', cell: item => item.modelVersion },
        { header: 'Dataset', cell: item => `${item.dataset} · ${item.datasetVersion}` },
        { header: 'Started', cell: item => <ModelRunTime value={item.startedAt}/> },
        { header: 'State', cell: item => <ModelRunStatus status={item.status}/> },
      ]}/>
    </Panel>
    <FilterBar label="Inspect a forecast training run">
      <SelectField label="Training run" options={data.map(item => ({ id: item.id, label: `${item.id} · ${item.modelVersion}` }))}
        value={run.id} change={setSelected}/>
    </FilterBar>
    <Panel title="Training run details" subtitle={run.id} action={<ModelRunStatus status={run.status}/>}>
      <div className="forecast-body">
        <dl className="forecast-facts">
          <div><dt>Model version</dt><dd>{run.modelVersion}</dd></div>
          <div><dt>Dataset</dt><dd>{run.dataset} · {run.datasetVersion}</dd></div>
          <div><dt>Started</dt><dd><ModelRunTime value={run.startedAt}/></dd></div>
          <div><dt>Finished</dt><dd><ModelRunTime value={run.finishedAt}/></dd></div>
        </dl>
        {run.note && <p>{run.note}</p>}
        <ModelRunParameters parameters={run.parameters} className="forecast-facts"/>
      </div>
    </Panel>
  </>;
}

function EvaluationScreen({ data, assetId }: { data: ForecastDataset; assetId: string }) {
  const [evaluationId, setEvaluationId] = useState('');
  const [comparisonId, setComparisonId] = useState('');
  const evaluations = data.evaluations.filter(item => item.assetId === assetId);
  const record = evaluations.find(item => item.id === evaluationId) ?? evaluations[0];
  if (!record) return <ResourceState kind="empty" message="No evaluation records are available for this asset."/>;
  const compatible = evaluations.filter(item => comparableForecastEvaluations(record, item));
  const comparison = compatible.find(item => item.id === comparisonId);
  const options = evaluations.map(item => ({
    id: item.id,
    label: `${item.modelVersion} · ${data.horizons.find(h => h.id === item.horizonId)?.label ?? item.horizonId} · ${item.window.from} to ${item.window.through}`,
  }));
  return <>
    <FilterBar label="Evaluation selection">
      <SelectField label="Evaluation" options={options} value={record.id} change={id => { setEvaluationId(id); setComparisonId(''); }}/>
      <SelectField label="Compare with" empty="No comparison" options={options.filter(item => compatible.some(entry => entry.id === item.id))}
        value={comparison?.id ?? ''} change={setComparisonId}/>
    </FilterBar>
    <p className="muted">{compatible.length ? 'Comparable records share the same asset, horizon, holdout, realized closes and metrics.'
      : 'No compatible evaluation shares these settings.'}</p>
    <EvaluationView record={record} comparison={comparison}/>
  </>;
}

function ForecastContent({ data, tab, adapter }: { data: ForecastDataset; tab: Tab; adapter: ForecastAdapter }) {
  const [params, setParams] = useSearchParams();
  const [simulations, setSimulations] = useState<Record<string, Simulation>>({});
  const requestedAsset = params.get('asset');
  const history = requestedAsset
    ? data.histories.find(item => item.asset.id === requestedAsset)
    : data.histories[0];
  const assetId = history?.asset.id ?? '';
  const horizon = data.horizons.find(item => item.id === (params.get('horizon') ?? data.horizons[0]?.id));
  const today = history?.sessions.at(-1) ?? '';
  const from = params.get('from') ?? history?.sessions[0] ?? '';
  const through = params.get('through') ?? today;
  const key = `${assetId}:${horizon?.id ?? ''}`;
  const simulation = simulations[key] ?? { status: 'idle' };
  const run = data.runs.find(item => item.assetId === assetId && item.horizonId === horizon?.id);
  const hasHorizon = tab.id === 'generate' || tab.id === 'uncertainty';

  function update(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    if (name === 'asset') {
      next.delete('from');
      next.delete('through');
    }
    setParams(next, { replace: true });
  }

  async function simulate() {
    if (!horizon || !assetId || simulation.status === 'pending') return;
    setSimulations(previous => ({ ...previous, [key]: { status: 'pending' } }));
    try {
      const result = await adapter.generate(assetId, horizon.id);
      if (result.assetId !== assetId || result.horizonId !== horizon.id) throw new Error('The sample run does not match its selection.');
      setSimulations(previous => ({ ...previous, [key]: { status: 'result', run: result } }));
    } catch {
      setSimulations(previous => ({ ...previous, [key]: { status: 'error' } }));
    }
  }

  if (!data.histories.length) return <ResourceState kind="empty" message="No sample forecasting assets are available."/>;

  return <>
    <FilterBar label="Forecast selection">
      <AssetSelector label="PSX asset" options={data.histories.map(({ asset }) => ({ id: asset.id, label: `${asset.symbol} · ${asset.name}` }))}
        value={assetId} onChange={value => update('asset', value)}/>
      {hasHorizon && <SelectField label="Sample horizon" empty="Choose a horizon" options={data.horizons} value={horizon?.id ?? ''}
        change={value => update('horizon', value)}/>}
      {tab.id === 'history' && history && <>
        <Field label="From date"><input type="date" value={from} onChange={event => update('from', event.target.value)}/></Field>
        <Field label="Through date"><input type="date" value={through} onChange={event => update('through', event.target.value)}/></Field>
      </>}
    </FilterBar>
    {!history ? <ResourceState kind="empty" message="This asset is unavailable in the forecasting sample catalog."/> : <>
      {tab.id === '' && <ForecastOverview data={data} history={history}/>}
      {tab.id === 'history' && <HistoryView history={history} from={from} through={through}/>}
      {tab.id === 'generate' && (horizon ? <GenerationView history={history} simulation={simulation} onGenerate={() => { void simulate(); }}/>
        : <ResourceState kind="empty" message="Choose a supported sample horizon to simulate a forecast."/>)}
      {tab.id === 'evaluation' && <EvaluationScreen key={assetId} data={data} assetId={assetId}/>}
      {tab.id === 'uncertainty' && <UncertaintyView history={history} run={run}/>}
    </>}
  </>;
}

export function ForecastWorkspace({ adapter, admin }: { adapter: ForecastAdapter; admin: boolean }) {
  const match = useMatch('/forecasts/:tab?');
  const tab = match ? tabs.find(item => item.id === (match.params.tab ?? '')) : undefined;
  const [params] = useSearchParams();
  const load = useCallback(() => adapter.loadForecasts(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  return <PageLayout eyebrow="FORECASTING ENGINE" title={tab?.title ?? 'Forecast page unavailable'}
    description={tab?.description ?? 'Choose a forecasting section to continue.'} action={<PreviewIndicator/>}>
    <div className="forecast-workspace">
      <nav className="forecast-tabs" aria-label="Forecasting sections">
        {tabs.filter(item => item.id !== 'training' || admin).map(item =>
          <NavLink key={item.id} end to={{ pathname: item.id ? `/forecasts/${item.id}` : '/forecasts', search: params.toString() }}>{item.label}</NavLink>)}
      </nav>
      {!tab ? <ResourceState kind="empty" message="This forecasting section could not be found."/>
        : tab.id === 'training' ? admin ? <TrainingHistory adapter={adapter}/>
          : <ResourceState kind="error" message="Administrator access is required for forecast training runs."/>
          : loading ? <ResourceState kind="loading" message="Loading forecasting preview"/>
            : error ? <ResourceState kind="error" message="Forecast data could not be loaded." onRetry={refresh}/>
              : data && <ForecastContent data={data} tab={tab} adapter={adapter}/>}
    </div>
  </PageLayout>;
}

export default function ForecastPreview() {
  const { session } = useAuth();
  const [adapter] = useState(() => createForecastFixtureAdapter(createNewsFixtureAdapter(), fixtureDataAdapter));
  return session.user ? <ForecastWorkspace key={session.user.id} adapter={adapter} admin={session.user.role === 'ADMIN'}/> : null;
}
