import { VolumeModels } from './VolumeModels';
import { HistoricalAnalysis } from './HistoricalAnalysis';
import { comparableEvaluations } from './model';
import { useCallback, useState } from 'react';
import {
  DataTable, FilterBar, PageLayout, ResourceState,
} from '../foundation/Primitives';
import { useResource } from '../hooks';
import { api, errorMessage } from '../api';
import { Badge, Field, Panel } from '../ui';
import { ModelRunParameters, ModelRunStatus, ModelRunTime } from '../foundation/ModelRunDetails';
import type { IntelligenceAdapter, IntelligenceModels } from './model';
import benchmark from '../../../../services/analytics/benchmark.json';
import './model-screens.css';

function SentimentBenchmark({ evaluation = false }: { evaluation?: boolean }) {
  const pct = (fraction: number) => (fraction * 100).toFixed(2) + '%';
  return <Panel title="Financial sentiment benchmark" subtitle={benchmark.dataset + ' / ' + benchmark.version}>
    <p>Human labels | {benchmark.train} training | {benchmark.validation} validation | {benchmark.test} test.
      Selected by validation macro F1 - <strong>{benchmark.selected}</strong>.</p>
    <p className="muted">Offline English sentence benchmark. Dates unavailable. Pakistan market performance is unknown.
      The synthetic controls below cannot activate these models.</p>
    {benchmark.models.map(model => <details key={model.name} open={model.name === benchmark.selected}>
      <summary>{model.name} | {evaluation ? 'Test accuracy ' + pct(model.accuracy) : 'Validation F1 ' + pct(model.validationF1)}</summary>
      {evaluation ? <>
        <p>Macro precision {pct(model.precision)} | Recall {pct(model.recall)} | F1 {pct(model.f1)}</p>
        <p>Confusion matrix by actual label. Predicted columns in order - {benchmark.labels.join(', ')}.</p>
        {model.confusion.map((row, i) => <div key={i}>{benchmark.labels[i]} - {row.join(' / ')}</div>)}
      </> : <p>Fit time {model.seconds} seconds</p>}
    </details>)}
  </Panel>;
}

type EvaluationRecord = IntelligenceModels['evaluations'][number];

interface ModelScreenProps {
  adapter: IntelligenceAdapter;
  preview: boolean;
}

const featureLabels = {
  sentiment: 'Sentiment analysis',
  anomaly: 'Anomaly detection',
  trend: 'Activity trends',
} as const;

const pakistanDate = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeZone: 'Asia/Karachi',
});
const number = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 3 });

function EvaluationPeriod({ record }: { record: EvaluationRecord }) {
  const { from, to } = record.period;
  return <>
    <time dateTime={from}>{pakistanDate.format(new Date(from))}</time>
    {' to '}
    <time dateTime={to}>{pakistanDate.format(new Date(to))}</time>
  </>;
}

function evaluationLabel(record: EvaluationRecord) {
  return `${record.runId.slice(0,8)} | ${featureLabels[record.feature]} · ${record.modelVersion} · ${record.period.from} to ${record.period.to}`;
}

export function RunHistory({ adapter, preview }: ModelScreenProps) {
  const load = useCallback(() => adapter.loadModels(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  const [runId, setRunId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function train() {
    setBusy(true);
    setMessage('');
    try {
      const result = await api.post<{runId:string}>('intelligence/train', {});
      setRunId(result.runId + '-sentiment');
      setMessage('Training finished. Review the batch in Model evaluation.');
    } catch (failure) { setMessage(errorMessage(failure)); }
    finally { setBusy(false); refresh(); }
  }
  const run = data?.runs.find(item => item.id === runId) ?? data?.runs[0];

  return <PageLayout eyebrow="ML INTELLIGENCE ENGINE" title="Model training runs"
    description={data?.syntheticEnabled === false ? 'Reviewed historical activity and the independent financial sentiment benchmark.' : preview ? 'Fit and evaluate models on synthetic articles and price history. Review all three results before activation.' : 'Inspect run history, model versions and training parameters.'}
    action={preview && data?.syntheticEnabled !== false && <Badge tone="demo">Synthetic data</Badge>}>
    <HistoricalAnalysis/>
    {data?.syntheticEnabled===false && <VolumeModels mode="train"/>}
    <SentimentBenchmark/>
    {data?.syntheticEnabled !== false && <button type="button" className="button button-primary" disabled={busy || loading}
      onClick={train}>{busy ? 'Training models...' : 'Train synthetic models'}</button>}
    {message && <p role="status">{message}</p>}
    {loading && <ResourceState kind="loading" message="Loading training runs…"/>}
    {error && <ResourceState kind="error" message="Training runs could not be loaded." onRetry={refresh}/>}
    {!loading && !error && data && data.syntheticEnabled !== false && (!run ? <ResourceState kind="empty" message="No model training runs are recorded."/> : <>
      <Panel title="Run history" subtitle="Started and finished times are shown in Pakistan Standard Time.">
        <DataTable caption="Model training run history" rows={data.runs} rowKey={item => item.id} columns={[
          { header: 'Run', cell: item => <strong>{item.id.slice(0,8)}</strong> },
          { header: 'Feature', cell: item => featureLabels[item.feature] },
          { header: 'Model version', cell: item => item.modelVersion },
          { header: 'Dataset', cell: item => <>{item.dataset} · {item.datasetVersion.slice(0,12)}</> },
          { header: 'Started', cell: item => <ModelRunTime value={item.startedAt}/> },
          { header: 'State', cell: item => <ModelRunStatus status={item.status}/> },
        ]}/>
      </Panel>
      <FilterBar label="Inspect a run">
        <Field label="Training run">
          <select value={run.id} onChange={event => setRunId(event.target.value)}>
            {data.runs.map(item => <option key={item.id} value={item.id}>
              {`${item.id.slice(0,8)} · ${featureLabels[item.feature]} · ${item.modelVersion}`}
            </option>)}
          </select>
        </Field>
      </FilterBar>
      <Panel title="Run details" subtitle={`${run.id} · ${featureLabels[run.feature]}`}
        action={<ModelRunStatus status={run.status}/>}>
        <div className="ml-model-content">
          <dl className="ml-model-facts">
            <div><dt>Model version</dt><dd>{run.modelVersion}</dd></div>
            <div><dt>Dataset</dt><dd>{run.dataset} · {run.datasetVersion}</dd></div>
            <div><dt>Started</dt><dd><ModelRunTime value={run.startedAt}/></dd></div>
            <div><dt>Finished</dt><dd><ModelRunTime value={run.finishedAt}/></dd></div>
            <div><dt>Artifact digest</dt><dd>{run.artifactDigest ? <code>{run.artifactDigest}</code> : 'Not recorded'}</dd></div>
          </dl>
          {run.note && <p className="muted">{run.note}</p>}
          <ModelRunParameters parameters={run.parameters} className="ml-model-facts"/>
        </div>
      </Panel>
    </>)}
  </PageLayout>;
}

export function ModelEvaluation({ adapter, preview }: ModelScreenProps) {
  const load = useCallback(() => adapter.loadModels(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  const [evaluationId, setEvaluationId] = useState('');
  const [comparisonId, setComparisonId] = useState('');
  const evaluation = data?.evaluations.find(record => record.id === evaluationId) ?? data?.evaluations[0];
  const comparisons = evaluation
    ? data?.evaluations.filter(record => comparableEvaluations(evaluation, record)) ?? []
    : [];
  const comparison = comparisons.find(record => record.id === comparisonId);
  const selected = data?.runs.find(item => item.id === evaluation?.runId);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  async function activate() {
    setBusy(true);
    setFailure('');
    try {
      await api.post('intelligence/activate', { runId: selected?.batchId });
      refresh();
    } catch (error) { setFailure(errorMessage(error)); }
    finally { setBusy(false); }
  }

  return <PageLayout eyebrow="ML INTELLIGENCE ENGINE" title="Model evaluation"
    description={data?.syntheticEnabled === false ? 'Reviewed historical activity and the independent financial sentiment benchmark.' : preview ? 'Measured on a small synthetic holdout. These scores cannot establish performance on real data.' : 'Review evaluation periods, model versions and measured metrics.'}
    action={preview && data?.syntheticEnabled !== false && <Badge tone="demo">Synthetic data</Badge>}>
    <HistoricalAnalysis/>
    {data?.syntheticEnabled===false && <VolumeModels mode="evaluate"/>}
    <SentimentBenchmark evaluation/>
    {loading && <ResourceState kind="loading" message="Loading model evaluations…"/>}
    {error && <ResourceState kind="error" message="Model evaluations could not be loaded." onRetry={refresh}/>}
    {!loading && !error && data && data.syntheticEnabled !== false && (!evaluation ? <ResourceState kind="empty" message="No model evaluations are recorded."/> : <>
      <FilterBar label="Evaluation selection">
        <Field label="Evaluation">
          <select value={evaluation.id} onChange={event => {
            setEvaluationId(event.target.value);
            setComparisonId('');
          }}>
            {data.evaluations.map(record => <option key={record.id} value={record.id}>{evaluationLabel(record)}</option>)}
          </select>
        </Field>
        <Field label="Compare with">
          <select value={comparison?.id ?? ''} onChange={event => setComparisonId(event.target.value)}
            aria-describedby="ml-comparison-help" disabled={!comparisons.length}>
            <option value="">No comparison</option>
            {comparisons.map(record => <option key={record.id} value={record.id}>{evaluationLabel(record)}</option>)}
          </select>
        </Field>
      </FilterBar>
      <p className="muted ml-model-comparison-help" id="ml-comparison-help">
        {comparisons.length
          ? 'Comparisons use the same feature, holdout split, evaluation window and metrics.'
          : 'No other evaluation shares this feature, holdout split, evaluation window and metrics.'}
      </p>
      <Panel title="Evaluation metrics" subtitle={featureLabels[evaluation.feature]}>
        {evaluation.metrics.length ? <DataTable caption="Model evaluation metrics" rows={evaluation.metrics}
          rowKey={metric => metric.name} columns={[
            { header: 'Metric', cell: metric => <strong>{metric.name}</strong> },
            { header: `Selected · ${evaluation.modelVersion}`, cell: metric => number.format(metric.value), numeric: true },
            ...(comparison ? [{
              header: `Comparison · ${comparison.modelVersion}`,
              cell: (metric: EvaluationRecord['metrics'][number]) => {
                const value = comparison.metrics.find(other => other.name === metric.name)?.value;
                return value === undefined ? 'Not reported' : number.format(value);
              },
              numeric: true,
            }] : []),
            { header: 'Documented criterion', cell: metric => metric.criterion ?? 'Not specified' },
          ]}/> : <ResourceState kind="empty" message="No metrics are recorded for the selected evaluation."/>}
      </Panel>
      <Panel title="Synthetic batch review">
        <div className="ml-model-content">
          {data.evaluations.filter(item => data.runs.some(run => run.id === item.runId && run.batchId === selected?.batchId))
            .map(item => <p key={item.id}>{featureLabels[item.feature]} {item.metrics.map(metric =>
              metric.name+' '+number.format(metric.value)+' ('+metric.criterion+')').join(', ')}</p>)}
          {selected?.batchId === data.activeId ? <p role="status">Active synthetic batch</p>
            : selected?.eligible ? <button type="button" className="button button-primary" disabled={busy} onClick={activate}>
              {busy ? 'Activating...' : 'Review and activate synthetic run'}</button>
            : <p>Batch did not pass all synthetic checks.</p>}
          {failure && <p role="alert">{failure}</p>}
        </div>
      </Panel>
      <Panel title="Evaluation period">
        <div className="ml-model-content">
          <dl className="ml-model-facts">
            <div><dt>Window</dt><dd><EvaluationPeriod record={evaluation}/></dd></div>
            <div><dt>Evaluation split</dt><dd>{evaluation.splitId}</dd></div>
            <div><dt>Selected run</dt><dd>{evaluation.runId}</dd></div>
            <div><dt>Selected sample count</dt><dd>{number.format(evaluation.support)}</dd></div>
            {comparison && <>
              <div><dt>Comparison run</dt><dd>{comparison.runId}</dd></div>
              <div><dt>Comparison sample count</dt><dd>{number.format(comparison.support)}</dd></div>
            </>}
          </dl>
          {evaluation.note && <p className="muted">{evaluation.modelVersion} · {evaluation.note}</p>}
          {comparison?.note && <p className="muted">{comparison.modelVersion} · {comparison.note}</p>}
        </div>
      </Panel>
    </>)}
  </PageLayout>;
}
