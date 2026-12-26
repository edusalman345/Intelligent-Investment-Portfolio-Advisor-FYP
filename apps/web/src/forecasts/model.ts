import type { PriceBar } from '@ifms/contracts';
import type { ModelRun } from '../intelligence/model';

export interface ForecastAsset {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly currency: 'PKR';
  readonly marketHref?: '/modules/preview';
}

export type ForecastObservation = Pick<PriceBar, 'time' | 'close' | 'source' | 'isDemo'>;

export interface AssetHistory {
  readonly asset: ForecastAsset;
  readonly sessions: readonly string[];
  readonly observations: readonly ForecastObservation[];
  readonly asOf: string;
  readonly freshness: 'current' | 'stale';
  readonly featureWindow: string;
  readonly trainingThrough: string | null;
  readonly holdout: { readonly from: string; readonly through: string } | null;
}

export interface ForecastHorizon {
  readonly id: string;
  readonly label: string;
}

export interface ForecastPoint {
  readonly date: string;
  readonly estimate: string;
  readonly interval: { readonly lower: string; readonly upper: string } | null;
}

// Scenario views can use the forecast, its dated input boundary and its uncertainty together.
export interface ForecastRun {
  readonly id: string;
  readonly assetId: string;
  readonly horizonId: string;
  readonly currency: ForecastAsset['currency'];
  readonly modelVersion: string;
  readonly inputCutoff: string | null;
  readonly generatedAt: string | null;
  readonly status: 'completed' | 'failed' | 'insufficient';
  readonly points: readonly ForecastPoint[];
  readonly uncertainty: {
    readonly reliability: 'low-confidence' | 'unavailable';
    readonly calibration: 'unavailable';
    readonly explanation: string;
  };
  readonly limitation: string;
}

export type ForecastTrainingRun = Omit<ModelRun, 'feature'>;

export interface ForecastEvaluation {
  readonly id: string;
  readonly assetId: string;
  readonly horizonId: string;
  readonly modelVersion: string;
  readonly currency: ForecastAsset['currency'];
  readonly splitId: string;
  readonly window: { readonly from: string; readonly through: string };
  readonly evaluatedAt: string | null;
  readonly status: 'completed' | 'awaiting-observations';
  readonly rows: readonly { readonly date: string; readonly issuedAt: string | null; readonly estimate: string; readonly actual: string | null }[];
  readonly metrics: readonly { readonly id: string; readonly name: string; readonly value: string; readonly definition: string }[];
}

export interface ForecastDataset {
  readonly histories: readonly AssetHistory[];
  readonly horizons: readonly ForecastHorizon[];
  readonly runs: readonly ForecastRun[];
  readonly evaluations: readonly ForecastEvaluation[];
}

export interface ForecastAdapter {
  loadForecasts(): Promise<ForecastDataset>;
  loadTraining(): Promise<readonly ForecastTrainingRun[]>;
  generate(assetId: string, horizonId: string): Promise<ForecastRun>;
}

const pktDay = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Karachi',
});

export function observationDay(time: string) {
  return pktDay.format(new Date(time));
}

export function historyWindow(history: AssetHistory, from: string, through: string) {
  return {
    sessions: history.sessions.filter(date => date >= from && date <= through),
    rows: history.observations.filter(row => {
      const date = observationDay(row.time);
      return date >= from && date <= through;
    }),
  };
}

export function observationsAtCutoff(history: AssetHistory, run: ForecastRun) {
  const cutoff = run.inputCutoff === null ? NaN : Date.parse(run.inputCutoff);
  return history.observations.filter(row => Date.parse(row.time) <= cutoff);
}

export function comparableForecastEvaluations(record: ForecastEvaluation, candidate: ForecastEvaluation) {
  return record.id !== candidate.id && record.status === 'completed' && candidate.status === 'completed'
    && record.assetId === candidate.assetId && record.horizonId === candidate.horizonId && record.currency === candidate.currency
    && record.splitId === candidate.splitId && record.window.from === candidate.window.from && record.window.through === candidate.window.through
    && record.rows.length === candidate.rows.length
    && record.rows.every((row, index) => row.date === candidate.rows[index]?.date && row.issuedAt !== null
      && row.issuedAt === candidate.rows[index]?.issuedAt && row.actual !== null && row.actual === candidate.rows[index]?.actual)
    && record.metrics.length > 0 && record.metrics.length === candidate.metrics.length
    && record.metrics.every(metric => candidate.metrics.some(other => metric.id === other.id && metric.definition === other.definition));
}
