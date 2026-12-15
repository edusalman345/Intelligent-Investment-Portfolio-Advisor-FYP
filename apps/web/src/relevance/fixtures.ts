import type { DetectedEvent, EventAdapter, EventEvidenceRef } from '../events/model';
import type { NewsAsset } from '../news/model';
import type {
  AssetEventMapping, HistoricalComparison, PortfolioRelevanceScore, PreviewPortfolio,
  RelevanceAdapter, RelevanceSector, SectorImpact,
} from './model';

const sectors: readonly RelevanceSector[] = [
  { id: 'energy', name: 'Energy', assetIds: ['PSO', 'OGDC'] },
  { id: 'banking', name: 'Commercial Banks', assetIds: ['HBL'] },
  { id: 'cement', name: 'Cement', assetIds: ['LUCK'] },
  { id: 'technology', name: 'Technology', assetIds: ['SYS'] },
];

type MappingFixture = Omit<AssetEventMapping, 'evidence'>;
type ImpactFixture = Omit<SectorImpact, 'evidence'>;
interface AnalysisFixture {
  readonly mappings: readonly MappingFixture[];
  readonly impacts: readonly ImpactFixture[];
  readonly comparisons: readonly HistoricalComparison[];
}

const analysisFixtures: Readonly<Partial<Record<string, AnalysisFixture>>> = {
  'energy-briefing': {
    mappings: [
      { id: 'pso-import-costs', assetId: 'PSO', entityId: 'company-pso', relationship: 'Direct', score: 0.78, confidence: 0.82,
        direction: { label: 'Upward', measure: 'Possible procurement costs' },
        rationale: 'The article tags PSO. This sample assigns a direct link to illustrate how higher import costs could affect procurement.' },
      { id: 'ogdc-sector-link', assetId: 'OGDC', entityId: 'company-ogdc', relationship: 'Indirect', score: 0.43, confidence: 0.56,
        rationale: 'The source lists OGDC as sector context. The link depends on energy pricing spillovers to upstream operations.' },
    ],
    impacts: [
      { sectorId: 'energy', direction: 'Upward', measure: 'Possible fuel procurement costs', confidence: 0.64,
        rationale: 'The briefing illustrates a higher import-cost scenario. The direction applies to procurement costs in that scenario. Equity-price direction is undetermined.' },
    ],
    comparisons: [
      { eventId: 'cement-freight-note', similarity: 0.44,
        rationale: 'Both briefings explore input-cost scenarios across different industries.',
        observation: 'The earlier coverage compared freight assumptions. Measured freight-cost and equity-price changes are unavailable.',
        limitation: 'There is no common cost series or comparable return window.' },
    ],
  },
  'energy-wire-review': {
    mappings: [
      { id: 'pso-repeat-coverage', assetId: 'PSO', entityId: 'company-pso', relationship: 'Uncertain', score: null, confidence: null,
        rationale: 'The PSO tag repeats the earlier article. A distinct event remains unconfirmed.' },
    ], impacts: [], comparisons: [],
  },
  'pso-volume-observation': {
    mappings: [
      { id: 'pso-volume-link', assetId: 'PSO', entityId: 'company-pso', relationship: 'Direct', score: 0.83, confidence: 0.91,
        direction: { label: 'Upward', measure: 'Observed trading volume' },
        rationale: 'The synthetic PSX market observation is explicitly tied to PSO.' },
    ],
    impacts: [
      { sectorId: 'energy', direction: 'Undetermined', measure: 'Sector-wide trading activity', confidence: null,
        rationale: 'One PSO volume observation gives insufficient coverage for sector direction.' },
    ],
    comparisons: [
      { eventId: 'energy-briefing', similarity: 0.67,
        rationale: 'The records share a PSX issuer and occurred during the same Pakistan calendar day.',
        observation: 'The earlier briefing described import-cost scenarios. The selected event supplies a synthetic PSO session-volume observation below.',
        limitation: 'The briefing provides no comparable volume observation or evidence of causation.' },
      { eventId: 'cement-freight-note', similarity: 0.24,
        rationale: 'Nearby PSX calendar context gives a low-similarity cross-sector comparison.',
        observation: 'The prior cement note compared freight assumptions. The records have no shared issuer.',
        limitation: 'The earlier note provides no comparable market series.' },
    ],
  },
  'bank-deposit-note': {
    mappings: [
      { id: 'hbl-deposit-association', assetId: 'HBL', entityId: 'company-hbl', relationship: 'Direct', score: 0.58, confidence: 0.68,
        rationale: 'The sample note has an HBL company tag. The deposit assumptions remain hypothetical.' },
    ],
    impacts: [
      { sectorId: 'banking', direction: 'Undetermined', measure: 'Sector deposit levels', confidence: null,
        rationale: 'Coverage is limited to one company-tagged planning note with no deposit observations.' },
    ],
    comparisons: [
      { eventId: 'pso-volume-observation', similarity: 0.19,
        rationale: 'The previous PSX session is a nearby market-period comparison with low similarity across sectors and event types.',
        observation: 'The earlier event records PSO volume above its sample baseline. The deposit note supplies planning assumptions.',
        limitation: 'The records measure different activity and provide no comparable outcomes for HBL deposits.' },
    ],
  },
  'cement-freight-note': {
    mappings: [
      { id: 'luck-freight-association', assetId: 'LUCK', entityId: 'company-luck', relationship: 'Direct', score: 0.63, confidence: 0.72,
        rationale: 'The catalog tags the sample note with LUCK. Higher freight costs could affect margins in this scenario.' },
    ],
    impacts: [
      { sectorId: 'cement', direction: 'Undetermined', measure: 'Sector freight costs', confidence: null,
        rationale: 'The source compares assumptions and provides no observed sector-wide change.' },
    ],
    comparisons: [],
  },
  'technology-dispatch': {
    mappings: [
      { id: 'sys-candidate', assetId: 'SYS', entityId: 'technology-company-candidate', relationship: 'Uncertain', score: null, confidence: null,
        rationale: 'The article tags SYS as a candidate. The wording leaves the company match uncertain.' },
      { id: 'unknown-technology-subject', assetId: null, entityId: 'technology-subject', relationship: 'Unresolved', score: null, confidence: null,
        rationale: 'The dispatch lacks an organization name that can be matched to a PSX issuer.' },
    ], impacts: [], comparisons: [],
  },
};

const portfolioFixtures = [
  { id: 'energy-income', name: 'Sample Energy & Income', holdingsAsOf: '2026-12-11T10:00:00Z', freshness: 'current',
    holdings: [
      { assetId: 'PSO', quantity: '700', averageCost: '390.00', valuePkr: '280000.00', weight: 0.28 },
      { assetId: 'OGDC', quantity: '800', averageCost: '170.00', valuePkr: '144000.00', weight: 0.144 },
      { assetId: 'HBL', quantity: '2880', averageCost: '195.00', valuePkr: '576000.00', weight: 0.576 },
    ] },
  { id: 'growth', name: 'Sample Growth', holdingsAsOf: '2026-12-04T10:00:00Z', freshness: 'stale',
    holdings: [
      { assetId: 'LUCK', quantity: '500', averageCost: '340.00', valuePkr: '175000.00', weight: null },
      { assetId: 'SYS', quantity: '800', averageCost: '132.00', valuePkr: null, weight: null },
    ] },
] as const;

function previewPortfolios(ownerId: string, assets: readonly NewsAsset[]): readonly PreviewPortfolio[] {
  return portfolioFixtures.map(portfolio => ({
    ...portfolio, ownerId, baseCurrency: 'PKR' as const,
    holdings: portfolio.holdings.flatMap(holding => {
      const asset = assets.find(item => item.id === holding.assetId);
      return asset ? [{ ...holding, symbol: asset.symbol, name: asset.name, costCurrency: 'PKR' }] : [];
    }),
  }));
}

const scoreVersion = 'preview-relevance-v1';

function previewScores(events: readonly DetectedEvent[], ownerId: string): readonly PortfolioRelevanceScore[] {
  return events.flatMap<PortfolioRelevanceScore>(event => {
    const evidence = (kind: EventEvidenceRef['kind']) => event.evidence.filter(item => item.kind === kind);
    const base = { eventId: event.id, portfolioId: 'energy-income', ownerId, version: scoreVersion };
    if (event.id === 'energy-briefing') {
      return [{
        ...base, score: 0.74, confidence: 0.66, assessedAt: '2026-12-12T06:20:00Z',
        factors: [
          { name: 'Asset relationship', assessment: 'One direct issuer link and one indirect sector link.', evidence: evidence('article').slice(0, 1) },
          { name: 'Portfolio exposure', assessment: 'Two sample holdings are covered by the PKR snapshot.', evidence: [] },
          { name: 'General event significance', assessment: 'The M6 briefing carries a moderate general assessment.', evidence: evidence('article').slice(0, 1) },
          { name: 'Evidence coverage', assessment: 'One briefing and an illustrative sentiment signal.', evidence: evidence('signal') },
          { name: 'Observed cost change', assessment: null, evidence: [] },
        ],
      }];
    }
    if (event.id === 'pso-volume-observation') {
      return [{
        ...base, score: 0.52, confidence: 0.71, assessedAt: '2026-12-11T10:40:00Z',
        factors: [
          { name: 'Asset relationship', assessment: 'The source associates the volume observation directly with PSO.', evidence: evidence('observation') },
          { name: 'Portfolio exposure', assessment: 'The sample portfolio has a valued PSO holding.', evidence: [] },
          { name: 'General event significance', assessment: 'M6 gives the single-session volume observation a moderate general assessment.', evidence: evidence('observation') },
          { name: 'Cross-session confirmation', assessment: null, evidence: [] },
        ],
      }];
    }
    if (event.id === 'cement-freight-note') {
      return [{
        ...base, portfolioId: 'growth', score: null, confidence: null, assessedAt: null,
        factors: [
          { name: 'Asset relationship', assessment: 'The note is tagged with the sample LUCK holding.', evidence: evidence('article') },
          { name: 'Portfolio weight', assessment: null, evidence: [] },
          { name: 'Observed sector cost change', assessment: null, evidence: [] },
        ],
      }];
    }
    return [];
  });
}

export function createRelevanceFixtureAdapter(eventAdapter: EventAdapter): RelevanceAdapter {
  return {
    async loadRelevance(ownerId) {
      const evidence = await eventAdapter.loadEvents();
      return {
        evidence,
        sectors,
        portfolios: previewPortfolios(ownerId, evidence.assets),
        scores: previewScores(evidence.events, ownerId),
        analyses: evidence.events.map(event => {
          const fixture = analysisFixtures[event.id];
          const corroboration = event.evidence.filter(ref => ref.id !== 'energy-import-cost-scenarios-wire');
          return {
            event,
            mappings: fixture?.mappings.map(mapping => ({ ...mapping, evidence: event.evidence })) ?? [],
            impacts: fixture?.impacts.map(impact => ({ ...impact, evidence: corroboration })) ?? [],
            comparisons: fixture?.comparisons.filter(comparison => evidence.events.some(previous =>
              previous.id === comparison.eventId && previous.occurredAt !== null && event.occurredAt !== null
              && Date.parse(previous.occurredAt) < Date.parse(event.occurredAt))) ?? [],
          };
        }),
      };
    },
  };
}
