import type { ArticleEvidence } from '../foundation/articleEvidence';
import type { NewsAsset } from '../news/model';

export type SignalKind = 'sentiment' | 'anomaly' | 'trend';
export type SignalStatus = 'ready' | 'low-confidence' | 'insufficient' | 'failed';

export interface AnalysisWindow {
  readonly from: string;
  readonly to: string;
}

interface SignalBase {
  readonly id: string;
  readonly assetId: string;
  readonly title: string;
  readonly observedAt: string;
  readonly modelVersion: string;
  readonly articleIds: readonly string[];
  readonly status: SignalStatus;
  readonly note: string | null;
}

export interface SentimentSignal extends SignalBase {
  readonly kind: 'sentiment';
  readonly classification: 'Positive' | 'Neutral' | 'Negative' | null;
  readonly confidence: number | null;
}

export interface AnomalySignal extends SignalBase {
  readonly kind: 'anomaly';
  readonly stream: 'Market' | 'News';
  readonly severity: 'High' | 'Moderate' | 'Low' | null;
  readonly observed: number | null;
  readonly baseline: number | null;
  readonly unit: string;
  readonly baselineWindow: AnalysisWindow;
  readonly magnitude: string | null;
  readonly marketEvidence: readonly { title: string; source: string; asOf: string }[];
}

export interface TrendSignal extends SignalBase {
  readonly kind: 'trend';
  readonly measure: 'Trading volume' | 'News activity';
  readonly direction: 'Increasing' | 'Decreasing' | 'Stable' | null;
  readonly window: AnalysisWindow;
  readonly points: readonly { date: string; value: number }[];
  readonly strength: string | null;
  readonly coverage: string | null;
}

export type Signal = SentimentSignal | AnomalySignal | TrendSignal;

export interface IntelligenceSignals {
  readonly assets: readonly NewsAsset[];
  readonly signals: readonly Signal[];
  readonly articles: readonly ArticleEvidence[];
}

export interface ModelRun {
  readonly id: string;
  readonly feature: SignalKind;
  readonly modelVersion: string;
  readonly dataset: string;
  readonly datasetVersion: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly status: 'queued' | 'running' | 'completed' | 'failed';
  readonly parameters: readonly { name: string; value: string }[];
  readonly artifactDigest: string | null;
  readonly note: string | null;
}

export interface ModelEvaluation {
  readonly id: string;
  readonly runId: string;
  readonly modelVersion: string;
  readonly feature: SignalKind;
  readonly period: AnalysisWindow;
  readonly splitId: string;
  readonly support: number;
  readonly metrics: readonly {
    name: 'Macro-F1' | 'Incident recall' | 'False alerts / symbol-week' | 'PR-AUC';
    value: number;
    criterion: string | null;
  }[];
  readonly note: string | null;
}

export interface IntelligenceModels {
  readonly runs: readonly ModelRun[];
  readonly evaluations: readonly ModelEvaluation[];
}

export interface IntelligenceAdapter {
  loadSignals(): Promise<IntelligenceSignals>;
  loadModels(): Promise<IntelligenceModels>;
}

export interface SignalFilters {
  readonly kind?: SignalKind;
  readonly assetId?: string;
  readonly from?: string;
  readonly to?: string;
}

const pakistanDate = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Karachi',
});

export function filterSignals(signals: readonly Signal[], { kind, assetId, from, to }: SignalFilters): readonly Signal[] {
  if (from && to && from > to) return [];

  return signals.filter(signal => {
    if (kind && signal.kind !== kind) return false;
    if (assetId && signal.assetId !== assetId) return false;
    if (!from && !to) return true;

    const timestamp = Date.parse(signal.observedAt);
    if (!Number.isFinite(timestamp)) return false;

    const date = pakistanDate.format(timestamp);
    return (!from || date >= from) && (!to || date <= to);
  });
}

export function comparableEvaluations(record: ModelEvaluation, candidate: ModelEvaluation): boolean {
  return candidate.id !== record.id && candidate.feature === record.feature
    && candidate.splitId === record.splitId
    && candidate.period.from === record.period.from && candidate.period.to === record.period.to
    && candidate.metrics.length === record.metrics.length
    && record.metrics.every(metric => candidate.metrics.some(other => other.name === metric.name));
}
