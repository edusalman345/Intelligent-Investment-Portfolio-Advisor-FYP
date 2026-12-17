import { articleEvidenceFromFeed } from '../foundation/articleEvidence';
import type { NewsAdapter } from '../news/model';
import type { IntelligenceAdapter, IntelligenceModels, Signal } from './model';

const recentWeek = { from: '2026-12-07', to: '2026-12-11' };
const signals: readonly Signal[] = [
  {
    id: 'hbl-news-anomaly', kind: 'anomaly', assetId: 'HBL', title: 'Unusual HBL news activity',
    observedAt: '2026-12-12T05:00:00Z', modelVersion: 'anomaly-v1', articleIds: ['bank-deposit-planning'],
    status: 'ready', note: 'The cited article is one of the fictional items observed on 12 December.',
    stream: 'News', severity: 'Moderate', observed: 7, baseline: 3, unit: 'items per day',
    baselineWindow: { from: '2026-12-05', to: '2026-12-11' }, magnitude: '4 items above baseline', marketEvidence: [],
  },
  {
    id: 'hbl-sentiment', kind: 'sentiment', assetId: 'HBL', title: 'Banking note sentiment',
    observedAt: '2026-12-12T04:30:00Z', modelVersion: 'sentiment-v2', articleIds: ['bank-deposit-planning'],
    status: 'ready', note: null, classification: 'Positive', confidence: 0.82,
  },
  {
    id: 'pso-volume-trend', kind: 'trend', assetId: 'PSO', title: 'PSO trading volume trend',
    observedAt: '2026-12-11T10:30:00Z', modelVersion: 'trend-v1', articleIds: [],
    status: 'ready', note: null, measure: 'Trading volume', direction: 'Increasing', window: recentWeek,
    points: [
      { date: '2026-12-07', value: 760_000 }, { date: '2026-12-08', value: 800_000 },
      { date: '2026-12-09', value: 860_000 }, { date: '2026-12-10', value: 910_000 },
      { date: '2026-12-11', value: 1_350_000 },
    ],
    strength: 'Moderate', coverage: '5 of 5 sample sessions',
  },
  {
    id: 'pso-volume-anomaly', kind: 'anomaly', assetId: 'PSO', title: 'Unusual PSO volume',
    observedAt: '2026-12-11T10:15:00Z', modelVersion: 'anomaly-v1', articleIds: [],
    status: 'ready', note: null, stream: 'Market', severity: 'High', observed: 1_350_000,
    baseline: 800_000, unit: 'shares', baselineWindow: { from: '2026-11-27', to: '2026-12-10' },
    magnitude: '550,000 shares above baseline', marketEvidence: [
      { title: 'Sample PSO session-volume observation', source: 'Synthetic PSX volume series', asOf: '2026-12-11T10:00:00Z' },
    ],
  },
  {
    id: 'hbl-news-trend', kind: 'trend', assetId: 'HBL', title: 'HBL news activity trend',
    observedAt: '2026-12-11T09:00:00Z', modelVersion: 'trend-v1', articleIds: [],
    status: 'ready', note: null, measure: 'News activity', direction: 'Stable', window: recentWeek,
    points: [
      { date: '2026-12-07', value: 3 }, { date: '2026-12-08', value: 4 },
      { date: '2026-12-09', value: 2 }, { date: '2026-12-10', value: 4 },
      { date: '2026-12-11', value: 3 },
    ],
    strength: 'Weak', coverage: '5 of 5 sample days',
  },
  {
    id: 'pso-sentiment', kind: 'sentiment', assetId: 'PSO', title: 'Energy briefing sentiment',
    observedAt: '2026-12-11T06:00:00Z', modelVersion: 'sentiment-v2', articleIds: ['energy-import-cost-scenarios'],
    status: 'ready', note: null, classification: 'Neutral', confidence: 0.73,
  },
  {
    id: 'luck-sentiment', kind: 'sentiment', assetId: 'LUCK', title: 'Freight note sentiment',
    observedAt: '2026-12-10T09:00:00Z', modelVersion: 'sentiment-v2', articleIds: ['cement-freight-cost-example'],
    status: 'ready', note: null, classification: 'Negative', confidence: 0.77,
  },
  {
    id: 'sys-sentiment', kind: 'sentiment', assetId: 'SYS', title: 'Technology dispatch sentiment',
    observedAt: '2026-12-09T20:15:00Z', modelVersion: 'sentiment-v2', articleIds: ['technology-metadata-example'],
    status: 'low-confidence', note: 'The publication date is unavailable and the sample text does not give a clear sentiment.',
    classification: null, confidence: 0.43,
  },
  {
    id: 'ogdc-news-trend', kind: 'trend', assetId: 'OGDC', title: 'OGDC news coverage gap',
    observedAt: '2026-12-09T09:00:00Z', modelVersion: 'trend-v1', articleIds: [],
    status: 'insufficient', note: 'The sample window has too few coverage days to assign a direction.',
    measure: 'News activity', direction: null, window: { from: '2026-12-07', to: '2026-12-09' },
    points: [], strength: null, coverage: '1 of 3 sample days',
  },
  {
    id: 'sys-news-anomaly', kind: 'anomaly', assetId: 'SYS', title: 'SYS activity check failed',
    observedAt: '2026-12-09T08:30:00Z', modelVersion: 'anomaly-v1', articleIds: [],
    status: 'failed', note: 'This preview simulates a failed observation check.', stream: 'News', severity: null,
    observed: null, baseline: null, unit: 'items per day', baselineWindow: { from: '2026-12-07', to: '2026-12-08' },
    magnitude: null, marketEvidence: [],
  },
];

const evaluationPeriod = { from: '2026-11-16', to: '2026-11-30' };
const sentimentParameters = [
  { name: 'Text features', value: 'TF-IDF' },
  { name: 'Estimator', value: 'Weighted logistic regression' },
  { name: 'Seed', value: '42' },
];

const models: IntelligenceModels = {
  runs: [
    {
      id: 'sentiment-v3', feature: 'sentiment', modelVersion: 'sentiment-v3', dataset: 'Sample financial sentences',
      datasetVersion: 'sample-r2', startedAt: '2026-12-10T09:00:00Z', finishedAt: '2026-12-10T09:02:00Z',
      status: 'failed', parameters: sentimentParameters, artifactDigest: null,
      note: 'The simulated run stopped during dataset validation.',
    },
    {
      id: 'trend-v2', feature: 'trend', modelVersion: 'trend-v2', dataset: 'Sample PSX activity windows',
      datasetVersion: 'sample-r2', startedAt: '2026-12-10T08:30:00Z', finishedAt: null,
      status: 'running', parameters: [{ name: 'Smoothing method', value: 'EWMA' }], artifactDigest: null,
      note: 'The simulated run is processing feature windows.',
    },
    {
      id: 'sentiment-v2', feature: 'sentiment', modelVersion: 'sentiment-v2', dataset: 'Sample financial sentences',
      datasetVersion: 'sample-r2', startedAt: '2026-12-08T08:00:00Z', finishedAt: '2026-12-08T08:05:00Z',
      status: 'completed', parameters: sentimentParameters, artifactDigest: null, note: null,
    },
    {
      id: 'anomaly-v1', feature: 'anomaly', modelVersion: 'anomaly-v1', dataset: 'Sample PSX incident labels',
      datasetVersion: 'sample-r1', startedAt: '2026-12-07T08:00:00Z', finishedAt: '2026-12-07T08:07:00Z',
      status: 'completed', parameters: [{ name: 'Estimator', value: 'Isolation Forest' }, { name: 'Baseline', value: 'Rolling median / MAD' }],
      artifactDigest: null, note: null,
    },
    {
      id: 'trend-v1', feature: 'trend', modelVersion: 'trend-v1', dataset: 'Sample PSX activity windows',
      datasetVersion: 'sample-r1', startedAt: '2026-12-06T08:00:00Z', finishedAt: '2026-12-06T08:06:00Z',
      status: 'completed', parameters: [{ name: 'Smoothing method', value: 'EWMA' }], artifactDigest: null, note: null,
    },
    {
      id: 'sentiment-v1', feature: 'sentiment', modelVersion: 'sentiment-v1', dataset: 'Sample financial sentences',
      datasetVersion: 'sample-r1', startedAt: '2026-12-05T08:00:00Z', finishedAt: '2026-12-05T08:04:00Z',
      status: 'completed', parameters: sentimentParameters, artifactDigest: null, note: null,
    },
  ],
  evaluations: [
    {
      id: 'sentiment-v2-holdout', runId: 'sentiment-v2', modelVersion: 'sentiment-v2', feature: 'sentiment',
      period: evaluationPeriod, splitId: 'sample-sentiment-holdout-v1', support: 180, metrics: [{ name: 'Macro-F1', value: 0.69, criterion: 'At least 0.65 and above majority baseline' }],
      note: 'The two sentiment versions use the same fictional Pakistan-relevant holdout. Its sample majority baseline is 0.28 macro-F1.',
    },
    {
      id: 'anomaly-v1-holdout', runId: 'anomaly-v1', modelVersion: 'anomaly-v1', feature: 'anomaly',
      period: evaluationPeriod, splitId: 'sample-anomaly-replay-v1', support: 24, metrics: [
        { name: 'Incident recall', value: 0.75, criterion: 'At least 0.70' },
        { name: 'False alerts / symbol-week', value: 1.5, criterion: 'At most 2' },
        { name: 'PR-AUC', value: 0.71, criterion: null },
      ],
      note: 'Support counts the fictional labelled incidents.',
    },
    {
      id: 'trend-v1-holdout', runId: 'trend-v1', modelVersion: 'trend-v1', feature: 'trend',
      period: evaluationPeriod, splitId: 'sample-trend-replay-v1', support: 90, metrics: [{ name: 'Macro-F1', value: 0.62, criterion: 'At least 0.60 and above no-change baseline' }],
      note: 'Support counts the fictional labelled activity windows.',
    },
    {
      id: 'sentiment-v1-holdout', runId: 'sentiment-v1', modelVersion: 'sentiment-v1', feature: 'sentiment',
      period: evaluationPeriod, splitId: 'sample-sentiment-holdout-v1', support: 180, metrics: [{ name: 'Macro-F1', value: 0.63, criterion: 'At least 0.65 and above majority baseline' }],
      note: 'The two sentiment versions use the same fictional Pakistan-relevant holdout. Its sample majority baseline is 0.28 macro-F1.',
    },
  ],
};

export function createIntelligenceFixtureAdapter(newsAdapter: Pick<NewsAdapter, 'loadFeed'>): IntelligenceAdapter {
  return {
    async loadSignals() {
      const feed = await newsAdapter.loadFeed();
      return { assets: feed.assets, signals, articles: articleEvidenceFromFeed(feed) };
    },
    async loadModels() { return models; },
  };
}
