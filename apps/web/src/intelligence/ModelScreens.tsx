import { comparableEvaluations } from './model';
import { useCallback, useState } from 'react';
import {
  DataTable, FilterBar, PageLayout, PreviewIndicator, ResourceState, StatusIndicator,
} from '../foundation/Primitives';
import { useResource } from '../hooks';
import { Badge, Field, Panel } from '../ui';
import type { IntelligenceAdapter, IntelligenceModels } from './model';
import './model-screens.css';

type TrainingRun = IntelligenceModels['runs'][number];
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

const pakistanTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});
const pakistanDate = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeZone: 'Asia/Karachi',
});
const number = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 3 });

function RunTime({ value }: { value: string | null }) {
  if (!value || !Number.isFinite(Date.parse(value))) return <>Not recorded</>;
  return <time dateTime={value}>{pakistanTime.format(new Date(value))} PKT</time>;
}

function RunStatus({ status }: { status: TrainingRun['status'] }) {
  return status === 'queued' ? <Badge>Queued</Badge> : <StatusIndicator status={status}/>;
}

function EvaluationPeriod({ record }: { record: EvaluationRecord }) {
  const { from, to } = record.period;
  return <>
    <time dateTime={from}>{pakistanDate.format(new Date(from))}</time>
    {' to '}
    <time dateTime={to}>{pakistanDate.format(new Date(to))}</time>
  </>;
}

function evaluationLabel(record: EvaluationRecord) {
  return `${featureLabels[record.feature]} · ${record.modelVersion} · ${record.period.from} to ${record.period.to}`;
}

export function RunHistory({ adapter, preview }: ModelScreenProps) {
  const load = useCallback(() => adapter.loadModels(), [adapter]);
  const { data, loading, error, refresh } = useResource(load);
  const [runId, setRunId] = useState('');
  const run = data?.runs.find(item => item.id === runId) ?? data?.runs[0];

  return <PageLayout eyebrow="ML INTELLIGENCE ENGINE" title="Model training runs"
    description={preview ? 'Inspect simulated run history, model versions and training parameters.' : 'Inspect run history, model versions and training parameters.'}
    action={preview && <PreviewIndicator/>}>
    {loading && <ResourceState kind="loading" message="Loading training runs…"/>}
    {error && <ResourceState kind="error" message="Training runs could not be loaded." onRetry={refresh}/>}
    {!loading && !error && data && (!run ? <ResourceState kind="empty" message="No model training runs are recorded."/> : <>
      <Panel title="Run history" subtitle="Started and finished times are shown in Pakistan Standard Time.">
        <DataTable caption="Model training run history" rows={data.runs} rowKey={item => item.id} columns={[
          { header: 'Run', cell: item => <strong>{item.id}</strong> },
          { header: 'Feature', cell: item => featureLabels[item.feature] },
          { header: 'Model version', cell: item => item.modelVersion },
          { header: 'Dataset', cell: item => <>{item.dataset} · {item.datasetVersion}</> },
          { header: 'Started', cell: item => <RunTime value={item.startedAt}/> },
          { header: 'State', cell: item => <RunStatus status={item.status}/> },
        ]}/>
      </Panel>
      <FilterBar label="Inspect a run">
        <Field label="Training run">
          <select value={run.id} onChange={event => setRunId(event.target.value)}>
            {data.runs.map(item => <option key={item.id} value={item.id}>
              {`${item.id} · ${featureLabels[item.feature]} · ${item.modelVersion}`}
            </option>)}
          </select>
        </Field>
      </FilterBar>
      <Panel title="Run details" subtitle={`${run.id} · ${featureLabels[run.feature]}`}
        action={<RunStatus status={run.status}/>}>
        <div className="ml-model-content">
          <dl className="ml-model-facts">
            <div><dt>Model version</dt><dd>{run.modelVersion}</dd></div>
            <div><dt>Dataset</dt><dd>{run.dataset} · {run.datasetVersion}</dd></div>
            <div><dt>Started</dt><dd><RunTime value={run.startedAt}/></dd></div>
            <div><dt>Finished</dt><dd><RunTime value={run.finishedAt}/></dd></div>
            <div><dt>Artifact digest</dt><dd>{run.artifactDigest ? <code>{run.artifactDigest}</code> : 'Not recorded'}</dd></div>
          </dl>
          {run.note && <p className="muted">{run.note}</p>}
          <h3>Run parameters</h3>
          {run.parameters.length ? <dl className="ml-model-facts">
            {run.parameters.map(parameter => <div key={parameter.name}>
              <dt>{parameter.name}</dt><dd>{parameter.value}</dd>
            </div>)}
          </dl> : <p className="muted">No parameters were recorded for this run.</p>}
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

  return <PageLayout eyebrow="ML INTELLIGENCE ENGINE" title="Model evaluation"
    description={preview ? 'Simulated model results for the documented evaluation metrics.' : 'Review evaluation periods, model versions and measured metrics.'}
    action={preview && <PreviewIndicator/>}>
    {loading && <ResourceState kind="loading" message="Loading model evaluations…"/>}
    {error && <ResourceState kind="error" message="Model evaluations could not be loaded." onRetry={refresh}/>}
    {!loading && !error && data && (!evaluation ? <ResourceState kind="empty" message="No model evaluations are recorded."/> : <>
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
