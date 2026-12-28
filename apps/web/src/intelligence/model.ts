import type { SignalKind, Signal, ModelEvaluation, IntelligenceModels, IntelligenceSignals } from '@ifms/contracts';
export type { SignalKind, SignalStatus, Signal, AnalysisWindow, ModelEvaluation, ModelRun, IntelligenceModels, IntelligenceSignals, SentimentSignal, AnomalySignal, TrendSignal } from '@ifms/contracts';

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
