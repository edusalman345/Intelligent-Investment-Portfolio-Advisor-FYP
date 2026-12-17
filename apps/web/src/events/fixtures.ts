import type { IntelligenceAdapter, Signal } from '../intelligence/model';
import type {
  DetectedEvent, EventAdapter, EventClassification, EventEntity, EventEvidenceRef,
  EventRelation, EventSignificance, EventType, MarketObservationEvidence, SignificanceFactor,
} from './model';

const signalSections = { sentiment: 'sentiment', anomaly: 'anomalies', trend: 'trends' } as const;
function signalPath(id: string, kind: Signal['kind']) {
  return `/intelligence/${signalSections[kind]}?${new URLSearchParams({ signal: id })}`;
}

const psoVolumeObservationId = 'pso-volume-anomaly:2026-12-11T10:00:00Z';
const energyArticle: EventEvidenceRef = {
  kind: 'article', id: 'energy-import-cost-scenarios', excerpt: 'Energy import-cost scenarios',
};
const energyWire: EventEvidenceRef = {
  kind: 'article', id: 'energy-import-cost-scenarios-wire', excerpt: 'revisits import-cost scenarios',
};
const energySignal: EventEvidenceRef = { kind: 'signal', id: 'pso-sentiment' };
const volumeObservation: EventEvidenceRef = { kind: 'observation', id: psoVolumeObservationId };
const bankArticle: EventEvidenceRef = {
  kind: 'article', id: 'bank-deposit-planning', excerpt: 'explores deposit planning',
};
const cementArticle: EventEvidenceRef = {
  kind: 'article', id: 'cement-freight-cost-example', excerpt: 'compares freight costs',
};
const technologyArticle: EventEvidenceRef = {
  kind: 'article', id: 'technology-metadata-example', excerpt: 'unknown publication date',
};

function previewClassification(label: EventType, confidence: number): EventClassification {
  return { label, confidence, method: 'Simulated taxonomy assignment', version: 'sample-taxonomy-v1' };
}

function unassessed(note: string): EventSignificance {
  return {
    level: null, score: null, confidence: null, version: 'sample-rubric-v1', assessedAt: null, note,
    factors: significanceFactors.map(name => ({ name, assessment: null, evidence: [] })),
  };
}

const significanceFactors: readonly SignificanceFactor['name'][] = [
  'Source quality', 'Corroboration', 'Event category', 'Magnitude', 'Available evidence',
];

const events: readonly DetectedEvent[] = [
  {
    id: 'energy-briefing', title: 'Sample energy import-cost briefing',
    summary: 'A fictional sector briefing explores fuel import-cost assumptions. PSO and OGDC are contextual asset tags from the source article.',
    occurredAt: '2026-12-11T04:30:00Z', detectedAt: '2026-12-12T06:00:00Z', confidence: 0.82,
    status: 'identified', statusNote: null,
    classifications: [previewClassification('Sector development', 0.8)],
    assetIds: ['PSO', 'OGDC'], entityIds: ['company-pso', 'company-ogdc', 'fuel-import-costs'],
    evidence: [energyArticle, energyWire, energySignal],
    significance: {
      level: 'Moderate', score: 0.62, confidence: 0.7, version: 'sample-rubric-v1', assessedAt: '2026-12-12T06:05:00Z',
      note: 'The sample rubric illustrates general significance. The briefing gives scenarios without recording an actual change in import costs.',
      factors: [
        { name: 'Source quality', assessment: 'Sector briefing from the fictional market desk.', evidence: [energyArticle] },
        { name: 'Corroboration', assessment: 'The wire item repeats the same story and adds no independent confirmation.', evidence: [energyArticle, energyWire] },
        { name: 'Event category', assessment: 'A sector development with two contextual PSX issuer tags.', evidence: [energyArticle] },
        { name: 'Magnitude', assessment: null, evidence: [energyArticle] },
        { name: 'Available evidence', assessment: 'The briefing and a neutral sample sentiment signal describe the coverage.', evidence: [energyArticle, energySignal] },
      ],
    },
  },
  {
    id: 'energy-wire-review', title: 'Sample energy follow-up under review',
    summary: 'A simulated detection attempt flags the next-day wire item as possible new activity. Its source group identifies it as repeat coverage of the briefing.',
    occurredAt: null, detectedAt: '2026-12-12T05:45:00Z', confidence: null,
    status: 'conflicting', statusNote: 'The later publication timestamp suggests a new item, while the duplicate group points to the earlier briefing. A separate event is unconfirmed.',
    classifications: [], assetIds: ['PSO'], entityIds: ['company-pso', 'fuel-import-costs'],
    evidence: [energyArticle, energyWire],
    significance: unassessed('The evidence does not establish a separate event to assess.'),
  },
  {
    id: 'bank-deposit-note', title: 'Sample bank deposit planning note',
    summary: 'A fictional research note compares deposit assumptions. Its HBL tag is a catalog association for the sample briefing.',
    occurredAt: '2026-12-12T03:30:00Z', detectedAt: '2026-12-12T04:40:00Z', confidence: 0.8,
    status: 'identified', statusNote: null,
    classifications: [previewClassification('Company development', 0.75)],
    assetIds: ['HBL'], entityIds: ['company-hbl', 'bank-deposits'], evidence: [bankArticle],
    significance: {
      level: 'Low', score: 0.31, confidence: 0.61, version: 'sample-rubric-v1', assessedAt: '2026-12-12T04:43:00Z',
      note: 'The planning note presents assumptions without a company disclosure or a recorded deposit change.',
      factors: [
        { name: 'Source quality', assessment: 'One fictional research note.', evidence: [bankArticle] },
        { name: 'Corroboration', assessment: null, evidence: [] },
        { name: 'Event category', assessment: 'Company planning context.', evidence: [bankArticle] },
        { name: 'Magnitude', assessment: null, evidence: [] },
        { name: 'Available evidence', assessment: 'Article and catalog issuer tag.', evidence: [bankArticle] },
      ],
    },
  },
  {
    id: 'pso-volume-observation', title: 'Sample PSO volume observation',
    summary: 'A synthetic Pakistan Stock Exchange session records higher trading volume against an earlier baseline.',
    occurredAt: '2026-12-11T10:00:00Z', detectedAt: '2026-12-11T10:20:00Z', confidence: 0.86,
    status: 'identified', statusNote: null,
    classifications: [previewClassification('Market activity', 0.9)],
    assetIds: ['PSO'], entityIds: ['company-pso'], evidence: [volumeObservation],
    significance: {
      level: 'Moderate', score: 0.57, confidence: 0.74, version: 'sample-rubric-v1', assessedAt: '2026-12-11T10:22:00Z',
      note: 'The sample represents one session. The related briefing supplies context for the timeline.',
      factors: [
        { name: 'Source quality', assessment: 'Synthetic PSX observation with a recorded time.', evidence: [volumeObservation] },
        { name: 'Corroboration', assessment: null, evidence: [] },
        { name: 'Event category', assessment: 'Observed trading volume activity.', evidence: [volumeObservation] },
        { name: 'Magnitude', assessment: 'The session volume exceeds the sample baseline.', evidence: [volumeObservation] },
        { name: 'Available evidence', assessment: 'One observation from the sample session series.', evidence: [volumeObservation] },
      ],
    },
  },
  {
    id: 'cement-freight-note', title: 'Sample cement freight comparison',
    summary: 'A fictional sector note compares freight assumptions. LUCK is an asset tag for the note.',
    occurredAt: '2026-12-10T08:00:00Z', detectedAt: '2026-12-10T09:15:00Z', confidence: 0.75,
    status: 'identified', statusNote: null,
    classifications: [previewClassification('Sector development', 0.76)],
    assetIds: ['LUCK'], entityIds: ['company-luck'], evidence: [cementArticle],
    significance: unassessed('The sample provides no magnitude or independent evidence for a significance assessment.'),
  },
  {
    id: 'technology-dispatch', title: 'Sample technology dispatch',
    summary: 'A fictional dispatch demonstrates an item with uncertain timing and unclear company references.',
    occurredAt: null, detectedAt: '2026-12-09T20:30:00Z', confidence: 0.38,
    status: 'insufficient', statusNote: 'The source lacks a publication time and enough detail to establish a distinct financial event.',
    classifications: [], assetIds: [], entityIds: ['technology-company-candidate', 'technology-subject'],
    evidence: [technologyArticle], significance: unassessed('The event time and distinct event are unconfirmed.'),
  },
  {
    id: 'cement-screening-attempt', title: 'Sample freight event screening attempt',
    summary: 'A simulated secondary detection attempt for the existing freight comparison stopped before returning an event.',
    occurredAt: null, detectedAt: '2026-12-10T09:20:00Z', confidence: null,
    status: 'failed', statusNote: 'The simulated secondary check stopped before it could return a result.',
    classifications: [], assetIds: [], entityIds: [], evidence: [cementArticle],
    significance: unassessed('A significance assessment requires a detection result.'),
  },
];

const relations: readonly EventRelation[] = [
  {
    fromEventId: 'energy-briefing', toEventId: 'pso-volume-observation', type: 'Shared entity', confidence: 0.87,
    note: 'Both records reference PSO on the same Pakistan calendar day. The volume observation describes a separate development.',
    evidence: [energyArticle, volumeObservation],
  },
  {
    fromEventId: 'energy-briefing', toEventId: 'energy-wire-review', type: 'Same development', confidence: 0.92,
    note: 'The original briefing and later wire item share one canonical News story.',
    evidence: [energyArticle, energyWire],
  },
];

const otherEntities: readonly EventEntity[] = [
  {
    id: 'fuel-import-costs', name: 'Fuel import costs', kind: 'Economic', status: 'resolved',
    assetId: null, candidateAssetIds: [], note: 'Economic subject recorded in the briefing.',
  },
  {
    id: 'bank-deposits', name: 'Bank deposits', kind: 'Economic', status: 'resolved',
    assetId: null, candidateAssetIds: [], note: 'Economic subject recorded in the sample note.',
  },
  {
    id: 'technology-company-candidate', name: 'Technology company reference', kind: 'Company', status: 'ambiguous',
    assetId: null, candidateAssetIds: ['SYS'], note: 'The source tags SYS. The available description leaves the company match uncertain.',
  },
  {
    id: 'technology-subject', name: 'Technology dispatch subject', kind: 'Organization', status: 'unresolved',
    assetId: null, candidateAssetIds: [], note: 'The available description does not name an organization that can be linked to the catalog.',
  },
];

function marketObservations(signals: readonly Signal[]): readonly MarketObservationEvidence[] {
  return signals.flatMap(signal => signal.kind !== 'anomaly' ? [] : signal.marketEvidence.map(item => ({
    id: `${signal.id}:${item.asOf}`,
    title: item.title,
    source: item.source,
    href: signalPath(signal.id, signal.kind),
    observedAt: item.asOf,
    assetId: signal.assetId,
    value: signal.observed,
    unit: signal.unit,
  })));
}

export function createEventFixtureAdapter(intelligenceAdapter: Pick<IntelligenceAdapter, 'loadSignals'>): EventAdapter {
  return {
    async loadEvents() {
      const evidence = await intelligenceAdapter.loadSignals();
      const companies: EventEntity[] = evidence.assets.filter(asset => asset.id !== 'SYS').map(asset => ({
        id: `company-${asset.id.toLowerCase()}`, name: asset.name, kind: 'Company', status: 'resolved',
        assetId: asset.id, candidateAssetIds: [], note: 'Issuer association from the PSX preview asset catalog.',
      }));
      return {
        events,
        relations,
        entities: [...companies, ...otherEntities],
        assets: evidence.assets,
        articles: evidence.articles,
        observations: marketObservations(evidence.signals),
        signals: evidence.signals.map(({ id, kind, title, observedAt, articleIds }) => ({
          id, kind, title, observedAt, articleIds,
          href: signalPath(id, kind),
        })),
      };
    },
  };
}
