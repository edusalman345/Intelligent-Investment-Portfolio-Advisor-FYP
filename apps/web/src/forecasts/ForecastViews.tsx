import type { ChartDataset } from 'chart.js';
import { Line } from 'react-chartjs-2';
import '../charts';
import { money } from '../format';
import { ModelRunTime } from '../foundation/ModelRunDetails';
import { DataTable, FinancialMetric, ResourceState, StatusIndicator } from '../foundation/Primitives';
import { Badge, Notice, Panel, TextLink } from '../ui';
import { historyWindow, observationDay, observationsAtCutoff, type AssetHistory, type ForecastDataset, type ForecastEvaluation, type ForecastRun } from './model';

function ForecastStatus({ status }: { status: ForecastRun['status'] | 'pending' }) {
  return status === 'insufficient' ? <Badge tone="warning">Insufficient history</Badge> : <StatusIndicator status={status}/>;
}

function plotSeries(caption: string, data: (number | null)[], color: string): ChartDataset<'line'> {
  return { label: caption, data, borderColor: color, backgroundColor: color, pointRadius: 3, borderWidth: 2, spanGaps: false };
}

function PriceTimeline({ label, dates, datasets, currency }: {
  label: string; dates: readonly string[]; datasets: ChartDataset<'line'>[]; currency: string;
}) {
  return <div className="forecast-chart">
    <Line role="img" aria-label={label} data={{ labels: [...dates], datasets }} options={{
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: datasets.length > 1, position: 'bottom' }, tooltip: {
        callbacks: { label: item => `${item.dataset.label} · ${money(String(item.parsed.y), currency)}` },
      } },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 4, autoSkipPadding: 12, maxRotation: 0 } },
        y: { ticks: { callback: value => money(String(value), currency), maxTicksLimit: 6 } },
      },
    }}/>
  </div>;
}

export function HistorySummary({ history }: { history: AssetHistory }) {
  const last = history.observations.at(-1);
  return <>
    {history.freshness === 'stale' && <Notice tone="info"><StatusIndicator status="stale"/> Latest sample closes lag the study snapshot.</Notice>}
    <div className="forecast-metrics">
      <FinancialMetric label="Latest observed close" value={last?.close ?? null} currency={history.asset.currency}
        detail={last ? <ModelRunTime value={last.time}/> : 'Closing price unavailable'}/>
      <FinancialMetric label="Historical coverage" value={`${history.observations.length} of ${history.sessions.length} sessions`}
        detail="Synthetic daily closing prices"/>
      <FinancialMetric label="Study snapshot" value={history.asset.symbol} detail={<ModelRunTime value={history.asOf}/>}/>
    </div>
  </>;
}

export function ForecastOverview({ data, history }: { data: ForecastDataset; history: AssetHistory }) {
  const runs = data.runs.filter(run => run.assetId === history.asset.id);
  const latest = runs.filter((run): run is ForecastRun & { generatedAt: string } => run.status === 'completed' && run.generatedAt !== null)
    .sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt))[0];
  const target = latest?.points.at(-1);
  return <>
    <HistorySummary history={history}/>
    <Panel title="Latest synthetic forecast">
      {latest ? <div className="forecast-body">
        {target && <FinancialMetric label="Synthetic closing estimate" value={target.estimate} currency={latest.currency}
          detail={`Target session ${target.date} · ${data.horizons.find(horizon => horizon.id === latest.horizonId)?.label ?? latest.horizonId}`}/>}
        <RunFacts run={latest}/>
        <p>{latest.limitation}</p>
        <UncertaintyContext run={latest}/>
        <TextLink to={`/forecasts/generate?${new URLSearchParams({ asset: history.asset.id, horizon: latest.horizonId })}`}>Open forecast generation</TextLink>
      </div> : <ResourceState kind="empty" message="A completed forecast is unavailable for this asset."/>}
    </Panel>
    <Panel title="Available forecast runs" subtitle="Preset outcomes for the supported sample horizons.">
      <DataTable caption="Forecast runs by sample horizon" rows={runs} rowKey={run => run.id} columns={[
        { header: 'Horizon', cell: run => data.horizons.find(horizon => horizon.id === run.horizonId)?.label ?? run.horizonId },
        { header: 'Model version', cell: run => run.modelVersion },
        { header: 'Status', cell: run => <ForecastStatus status={run.status}/> },
        { header: 'Run limitation', cell: run => run.limitation },
      ]}/>
    </Panel>
  </>;
}

export function HistoryView({ history, from, through }: { history: AssetHistory; from: string; through: string }) {
  const { sessions, rows } = historyWindow(history, from, through);
  const { currency, marketHref } = history.asset;
  const byDay = new Map(rows.map(row => [observationDay(row.time), row]));
  return <>
    <HistorySummary history={history}/>
    <Panel title="Historical closing prices" subtitle="Daily study sessions in Pakistan Standard Time. Missing observations appear as chart gaps.">
      {from > through ? <Notice>Choose an end date on or after the start date.</Notice> : !sessions.length
        ? <ResourceState kind="empty" message="No sample trading sessions fall inside this date range."/> : <div className="forecast-body">
          <p>{rows.length} of {sessions.length} sessions have closing prices in this range.</p>
          {rows.length < sessions.length && <Notice tone="info">Incomplete history. Missing closes remain unavailable.</Notice>}
          {rows.length ? <PriceTimeline label="Historical synthetic closing prices" dates={sessions} currency={currency}
            datasets={[plotSeries('Observed close', sessions.map(date => {
              const row = byDay.get(date);
              return row ? Number(row.close) : null;
            }), '#177b69')]}/> : <ResourceState kind="empty" message="Insufficient history for the selected range."/>}
          <details className="forecast-details" open><summary>Historical observations table</summary>
            <DataTable caption="Historical closing price observations" rows={sessions} rowKey={date => date} columns={[
              { header: 'Session (PKT)', cell: date => date },
              { header: 'Close (PKR)', cell: date => money(byDay.get(date)?.close, currency), numeric: true },
              { header: 'Observed at', cell: date => <ModelRunTime value={byDay.get(date)?.time ?? null}/> },
              { header: 'Provenance', cell: date => byDay.get(date)?.source ?? 'Missing observation' },
            ]}/>
          </details>
        </div>}
    </Panel>
    <Panel title="Study inputs">
      <div className="forecast-body">
        <dl className="forecast-facts">
          <div><dt>Feature window</dt><dd>{history.featureWindow}</dd></div>
          <div><dt>Observation interval</dt><dd>Daily close in PKR</dd></div>
          <div><dt>Training through</dt><dd>{history.trainingThrough ?? 'Unavailable'}</dd></div>
          <div><dt>Evaluation holdout</dt><dd>{history.holdout ? `${history.holdout.from} to ${history.holdout.through}` : 'Unavailable'}</dd></div>
        </dl>
        {marketHref && <p><TextLink to={marketHref}>Open OGDC sample market history</TextLink>{' '}· Earlier M3-style price-history example</p>}
      </div>
    </Panel>
  </>;
}

function RunFacts({ run }: { run: ForecastRun }) {
  return <dl className="forecast-facts">
    <div><dt>Forecast status</dt><dd><ForecastStatus status={run.status}/></dd></div>
    <div><dt>Model version</dt><dd>{run.modelVersion}</dd></div>
    <div><dt>Input cutoff</dt><dd><ModelRunTime value={run.inputCutoff}/></dd></div>
    <div><dt>Generated at</dt><dd><ModelRunTime value={run.generatedAt}/></dd></div>
  </dl>;
}

function UncertaintyContext({ run }: { run: ForecastRun }) {
  const hasBounds = run.points.some(point => point.interval);
  return <Notice tone="info">
    <Badge tone="warning">{run.uncertainty.reliability === 'low-confidence' ? 'Low confidence' : 'Uncertainty unavailable'}</Badge>
    {' '}<strong>Calibration unavailable.</strong> {run.uncertainty.explanation}
    {hasBounds && ' Lower and upper bounds are available for the plotted estimates.'}
    {' '}Forecasts are uncertain estimates. Realized prices may differ.
  </Notice>;
}

function ForecastPlot({ history, run }: { history: AssetHistory; run: ForecastRun }) {
  const rows = observationsAtCutoff(history, run);
  const dates = new Map(rows.map(row => [observationDay(row.time), Number(row.close)]));
  const cutoffDate = run.inputCutoff ? observationDay(run.inputCutoff) : null;
  const past = history.sessions.filter(date => cutoffDate !== null && date <= cutoffDate);
  const targets = run.points.map(point => point.date);
  const unavailablePast = past.map(() => null);
  const datasets = [
    plotSeries('Observed close', [...past.map(date => dates.get(date) ?? null), ...targets.map(() => null)], '#177b69'),
    { ...plotSeries('Synthetic estimate', [...unavailablePast, ...run.points.map(point => Number(point.estimate))], '#985b22'), borderDash: [6, 4] },
  ];
  const hasBounds = run.points.some(point => point.interval);
  if (hasBounds) {
    datasets.push(
      plotSeries('Lower bound', [...unavailablePast, ...run.points.map(point => point.interval ? Number(point.interval.lower) : null)], '#577b89'),
      {
        ...plotSeries('Upper bound', [...unavailablePast, ...run.points.map(point => point.interval ? Number(point.interval.upper) : null)], '#577b89'),
        backgroundColor: '#577b8930', fill: '-1',
      },
    );
  }
  return <>
    <PriceTimeline label={hasBounds ? 'Historical closes and synthetic forecasts with uncertainty bounds' : 'Historical closes and synthetic forecast estimates'}
      dates={[...past, ...targets]} currency={run.currency} datasets={datasets}/>
    <p className="muted">Observed closes end at the input cutoff. Forecast estimates begin on the following sample target sessions.</p>
    <details className="forecast-details" open><summary>Forecast data table</summary>
      <DataTable caption="Synthetic forecast estimates and bounds" rows={run.points} rowKey={point => point.date} columns={[
        { header: 'Target session (PKT)', cell: point => point.date },
        { header: 'Synthetic estimate', cell: point => money(point.estimate, run.currency), numeric: true },
        { header: 'Lower bound', cell: point => point.interval ? money(point.interval.lower, run.currency) : 'Unavailable', numeric: true },
        { header: 'Upper bound', cell: point => point.interval ? money(point.interval.upper, run.currency) : 'Unavailable', numeric: true },
      ]}/>
    </details>
  </>;
}

export type Simulation = { status: 'idle' | 'pending' | 'error' } | { status: 'result'; run: ForecastRun };

export function GenerationView({ history, simulation, onGenerate }: {
  history: AssetHistory; simulation: Simulation; onGenerate: () => void;
}) {
  return <>
    {history.freshness === 'stale' && <Notice tone="info"><StatusIndicator status="stale"/> Recent sample closes are missing.</Notice>}
    <Panel title="Simulation" subtitle="The selected asset and horizon choose a deterministic fixture outcome."
      action={<button type="button" className="button button-primary" disabled={simulation.status === 'pending'} onClick={onGenerate}>Simulate forecast</button>}>
      {simulation.status === 'pending' ? <ResourceState kind="loading" message="Forecast simulation pending"/>
        : simulation.status === 'error' ? <ResourceState kind="error" message="The sample forecast could not be loaded." onRetry={onGenerate}/>
          : simulation.status === 'idle' ? <div className="forecast-body"><p>Run the simulation to inspect its synthetic result and recorded input cutoff.</p></div>
            : simulation.status === 'result' && <div className="forecast-body">
              <RunFacts run={simulation.run}/>
              <p>{simulation.run.limitation}</p>
              {simulation.run.status === 'completed' && <>
                <UncertaintyContext run={simulation.run}/>
                <ForecastPlot history={history} run={simulation.run}/>
              </>}
            </div>}
    </Panel>
  </>;
}

export function UncertaintyView({ history, run }: { history: AssetHistory; run: ForecastRun | undefined }) {
  if (!run || run.status !== 'completed') return <ResourceState kind="empty" message="No completed sample forecast is available to report uncertainty."/>;
  return <Panel title="Forecast bounds and calibration" subtitle="Synthetic estimates and their available uncertainty context.">
    <div className="forecast-body">
      <RunFacts run={run}/>
      <p>{run.limitation}</p>
      <UncertaintyContext run={run}/>
      <ForecastPlot history={history} run={run}/>
    </div>
  </Panel>;
}

export function EvaluationView({ record, comparison }: { record: ForecastEvaluation; comparison?: ForecastEvaluation | undefined }) {
  return <>
    <Panel title="Evaluation period" subtitle="Synthetic holdout and realized sample observations.">
      <div className="forecast-body">
        <dl className="forecast-facts">
          <div><dt>Model version</dt><dd>{record.modelVersion}</dd></div>
          <div><dt>Holdout window (PKT)</dt><dd>{record.window.from} to {record.window.through}</dd></div>
          <div><dt>Evaluation split</dt><dd>{record.splitId}</dd></div>
          <div><dt>Evaluated at</dt><dd><ModelRunTime value={record.evaluatedAt}/></dd></div>
        </dl>
        {record.status === 'awaiting-observations' && <Notice tone="info">Evaluation unavailable. Realized prices for these targets are outside the sample observation cutoff.</Notice>}
      </div>
    </Panel>
    <Panel title="Forecasts and realized closes">
      <DataTable caption="Estimates compared with realized closing prices" rows={record.rows} rowKey={row => row.date} columns={[
        { header: 'Target session (PKT)', cell: row => row.date },
        { header: 'Issued at', cell: row => <ModelRunTime value={row.issuedAt}/> },
        { header: record.modelVersion + ' estimate', cell: row => money(row.estimate, record.currency), numeric: true },
        ...(comparison ? [{
          header: comparison.modelVersion + ' estimate',
          cell: (row: ForecastEvaluation['rows'][number]) => money(comparison.rows.find(item => item.date === row.date)?.estimate, record.currency),
          numeric: true,
        }] : []),
        { header: 'Realized close', cell: row => row.actual === null ? 'Awaiting observation' : money(row.actual, record.currency), numeric: true },
      ]}/>
    </Panel>
    <Panel title="Evaluation metrics">
      {record.metrics.length ? <DataTable caption="Synthetic evaluation metrics" rows={record.metrics} rowKey={metric => metric.id} columns={[
        { header: 'Metric', cell: metric => metric.name },
        { header: record.modelVersion, cell: metric => money(metric.value, record.currency), numeric: true },
        ...(comparison ? [{
          header: comparison.modelVersion, cell: (metric: ForecastEvaluation['metrics'][number]) =>
            money(comparison.metrics.find(item => item.id === metric.id)?.value, record.currency), numeric: true,
        }] : []),
        { header: 'Definition', cell: metric => metric.definition },
      ]}/> : <ResourceState kind="empty" message="Metrics require realized closes for this evaluation window."/>}
    </Panel>
  </>;
}
