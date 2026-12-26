import type { FoundationDataAdapter } from '../foundation/data';
import type { NewsAdapter } from '../news/model';
import type { AssetHistory, ForecastAdapter, ForecastDataset, ForecastEvaluation, ForecastObservation, ForecastRun, ForecastTrainingRun } from './model';

const studyTime = '2026-12-16T10:20:00Z';
const closingTime = (day: string) => `2026-12-${day}T10:00:00Z`;
const source = 'IIPA synthetic PSX closing series';
const sessions = ['07', '08', '09', '10', '11', '14', '15', '16'].map(day => `2026-12-${day}`);
const horizons = [{ id: '1-session', label: '1 trading session' }, { id: '2-sessions', label: '2 trading sessions' }];
const studyBars: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  OGDC: [['07', '173.00'], ['08', '174.50'], ['09', '176.00'], ['10', '178.00'], ['11', '180.00'], ['14', '179.00'], ['15', '181.00'], ['16', '182.00']],
  PSO: [['07', '390.00'], ['08', '391.00'], ['10', '397.00'], ['11', '400.00']],
  SYS: [['16', '550.00']],
};
const historyOf = (assetId: string): readonly ForecastObservation[] => (studyBars[assetId] ?? [])
  .map(([day, close]) => ({ time: closingTime(day), close, source, isDemo: true }));
const noCalibration = {
  reliability: 'unavailable', calibration: 'unavailable',
  explanation: 'The fixture includes no calibration evidence or interval bounds for this run.',
} as const;
const lowConfidence = {
  reliability: 'low-confidence', calibration: 'unavailable',
  explanation: 'The sample uses a short history and illustrates possible bounds. Their probability coverage has not been calibrated.',
} as const;

const runs: readonly ForecastRun[] = [
  {
    id: 'ogdc-one', assetId: 'OGDC', horizonId: '1-session', currency: 'PKR', modelVersion: 'forecast-preview-v2',
    inputCutoff: closingTime('16'), generatedAt: studyTime, status: 'completed',
    points: [{ date: '2026-12-17', estimate: '183.00', interval: { lower: '176.00', upper: '190.00' } }],
    uncertainty: lowConfidence, limitation: 'The preset estimate reflects the closing-price sample available at the input cutoff.',
  },
  {
    id: 'ogdc-two', assetId: 'OGDC', horizonId: '2-sessions', currency: 'PKR', modelVersion: 'forecast-preview-v2',
    inputCutoff: closingTime('16'), generatedAt: studyTime, status: 'completed',
    points: [
      { date: '2026-12-17', estimate: '183.00', interval: { lower: '176.00', upper: '190.00' } },
      { date: '2026-12-18', estimate: '184.50', interval: { lower: '175.00', upper: '194.00' } },
    ],
    uncertainty: lowConfidence, limitation: 'Illustrative values are supplied for two sample trading sessions.',
  },
  {
    id: 'pso-one', assetId: 'PSO', horizonId: '1-session', currency: 'PKR', modelVersion: 'forecast-preview-pso-v1',
    inputCutoff: closingTime('11'), generatedAt: '2026-12-11T10:20:00Z', status: 'completed',
    points: [{ date: '2026-12-14', estimate: '401.00', interval: null }],
    uncertainty: noCalibration, limitation: 'This stored sample has stale inputs. The target session has no realized value in this dataset.',
  },
  ...(['PSO', 'SYS'] as const).map((assetId): ForecastRun => ({
    id: `${assetId.toLowerCase()}-two`, assetId, horizonId: '2-sessions', currency: 'PKR', modelVersion: 'forecast-preview-v2',
    inputCutoff: historyOf(assetId).at(-1)?.time ?? null, generatedAt: null,
    status: assetId === 'PSO' ? 'failed' : 'insufficient',
    points: [], uncertainty: noCalibration, limitation: assetId === 'PSO'
      ? 'The simulated run stopped because recent closing prices were unavailable.'
      : 'The sample contains only one closing price. More observations are needed.',
  })),
  {
    id: 'sys-one', assetId: 'SYS', horizonId: '1-session', currency: 'PKR', modelVersion: 'forecast-preview-v2',
    inputCutoff: closingTime('16'), generatedAt: null, status: 'insufficient',
    points: [], uncertainty: noCalibration, limitation: 'The sample contains only one closing price. More observations are needed.',
  },
];

const training: readonly ForecastTrainingRun[] = [
  {
    id: 'forecast-train-002', modelVersion: 'forecast-preview-v2', dataset: 'Synthetic OGDC daily closes', datasetVersion: 'psx-study-v1',
    startedAt: '2026-12-08T10:05:00Z', finishedAt: '2026-12-08T10:15:00Z', status: 'completed', artifactDigest: null,
    parameters: [
      { name: 'Training cutoff', value: '2026-12-07' },
      { name: 'Input cadence', value: 'Daily closing prices' },
      { name: 'Validation split', value: 'Chronological sample holdout, 2026-12-09 to 2026-12-11' },
    ],
    note: 'This fixture records a completed training status for interface testing.',
  },
  {
    id: 'forecast-train-001', modelVersion: 'forecast-preview-v1', dataset: 'Synthetic OGDC daily closes', datasetVersion: 'psx-study-v1',
    startedAt: '2026-12-08T09:30:00Z', finishedAt: '2026-12-08T09:45:00Z', status: 'completed', artifactDigest: null,
    parameters: [{ name: 'Training cutoff', value: '2026-12-07' }, { name: 'Input cadence', value: 'Daily closing prices' }],
    note: 'An earlier sample version is retained for the compatible holdout comparison.',
  },
  {
    id: 'forecast-train-003', modelVersion: 'forecast-preview-v3', dataset: 'Synthetic PSO daily closes', datasetVersion: 'psx-study-v1',
    startedAt: '2026-12-16T10:05:00Z', finishedAt: '2026-12-16T10:10:00Z', status: 'failed', artifactDigest: null,
    parameters: [{ name: 'Split validation', value: 'Chronological split required' }],
    note: 'The simulated run stopped during split validation because the sample has gaps.',
  },
  {
    id: 'forecast-train-pso-001', modelVersion: 'forecast-preview-pso-v1', dataset: 'Synthetic PSO daily closes', datasetVersion: 'psx-study-v1',
    startedAt: '2026-12-11T10:05:00Z', finishedAt: '2026-12-11T10:12:00Z', status: 'completed', artifactDigest: null,
    parameters: [{ name: 'Training cutoff', value: '2026-12-10' }, { name: 'Missing closes', value: 'Retained as gaps' }],
    note: 'This archived model version supplies the stored one-session PSO example.',
  },
];

function completedEvaluation(id: string, version: string, horizonId: string, estimates: readonly string[], error: string): ForecastEvaluation {
  const series = historyOf('OGDC');
  const distance = horizonId === '2-sessions' ? 2 : 1;
  const firstTarget = distance + 1;
  const rows = series.slice(firstTarget, 5).map((row, index) => ({
    date: row.time.slice(0, 10), estimate: estimates[index]!, actual: row.close,
    issuedAt: `${series[firstTarget + index - distance]!.time.slice(0, 10)}T10:20:00Z`,
  }));
  return {
    id, assetId: 'OGDC', horizonId, currency: 'PKR', modelVersion: version,
    splitId: 'ogdc-holdout-dec09-11', window: { from: rows[0]!.date, through: rows.at(-1)!.date },
    evaluatedAt: '2026-12-11T10:40:00Z', status: 'completed', rows,
    metrics: [{ id: 'mae-pkr', name: 'Mean absolute error (MAE)', value: error,
      definition: 'Mean absolute difference between the estimated and realized closing prices, expressed in PKR.' }],
  };
}

const evaluations: readonly ForecastEvaluation[] = [
  completedEvaluation('ogdc-holdout-v2', 'forecast-preview-v2', '1-session', ['174.00', '178.00', '181.00'], '1.00'),
  completedEvaluation('ogdc-holdout-v1', 'forecast-preview-v1', '1-session', ['175.00', '179.00', '178.00'], '1.33'),
  completedEvaluation('ogdc-holdout-two', 'forecast-preview-v2', '2-sessions', ['177.00', '179.00'], '1.00'),
  ...runs.filter(run => run.status === 'completed').map((run): ForecastEvaluation => ({
    id: `${run.id}-awaiting`, assetId: run.assetId, horizonId: run.horizonId, currency: run.currency, modelVersion: run.modelVersion,
    splitId: 'future-observations', window: { from: run.points[0]!.date, through: run.points.at(-1)!.date },
    evaluatedAt: null, status: 'awaiting-observations', metrics: [],
    rows: run.points.map(({ date, estimate }) => ({ date, estimate, issuedAt: run.generatedAt, actual: null })),
  })),
];

export function createForecastFixtureAdapter(news: Pick<NewsAdapter, 'loadFeed'>, market: FoundationDataAdapter): ForecastAdapter {
  return {
    async loadForecasts(): Promise<ForecastDataset> {
      const [catalog, example] = await Promise.all([news.loadFeed(), market.load()]);
      const hasOgdcReference = example.mode === 'synthetic' && example.status === 'ready'
        && example.assets.some(asset => asset.id === 'fixture-ogdc' && asset.symbol === 'OGDC') && example.series.length > 0;
      const histories = Object.keys(studyBars).flatMap((assetId): AssetHistory[] => {
        const asset = catalog.assets.find(item => item.id === assetId);
        if (!asset) return [];
        return [{
          asset: { ...asset, currency: 'PKR', ...(assetId === 'OGDC' && hasOgdcReference ? { marketHref: '/modules/preview' } : {}) },
          sessions, observations: historyOf(assetId), asOf: studyTime,
          freshness: assetId === 'PSO' ? 'stale' : 'current',
          featureWindow: 'Eight recorded study sessions',
          trainingThrough: assetId === 'OGDC' ? '2026-12-07' : null,
          holdout: assetId === 'OGDC' ? { from: '2026-12-09', through: '2026-12-11' } : null,
        }];
      });
      return { histories, horizons, runs, evaluations };
    },
    async loadTraining() { return training; },
    async generate(assetId, horizonId) {
      const run = runs.find(item => item.assetId === assetId && item.horizonId === horizonId);
      if (!run) throw new Error('This asset and horizon are unavailable.');
      await new Promise(resolve => setTimeout(resolve, 420));
      return run;
    },
  };
}
