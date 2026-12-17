import type { FoundationDataAdapter } from '../foundation/data';
import { formatRelevancePercent, ownedPortfolios, type PreviewPortfolio, type RelevanceAdapter, type RelevanceSector } from '../relevance/model';
import { pricedCoverage, type PortfolioRiskSnapshot, type RiskAdapter, type RiskObservation, type SectorExposure, type VolatilityWindow } from './model';

const source = 'IIPA sample PSX end-of-day valuation';

const quotePrices: Readonly<Record<string, string>> = {
  PSO: '400.00', OGDC: '180.00', HBL: '200.00', LUCK: '350.00',
};
const pricedWeights: Readonly<Record<string, number>> = {
  PSO: 0.28, OGDC: 0.144, HBL: 0.576, LUCK: 1,
};

const sectorFixtures: Readonly<Record<string, readonly SectorExposure[]>> = {
  'energy-income': [
    { sectorId: 'energy', pricedValue: '424000.00', pricedWeight: 0.424 },
    { sectorId: 'banking', pricedValue: '576000.00', pricedWeight: 0.576 },
  ],
  growth: [
    { sectorId: 'cement', pricedValue: '175000.00', pricedWeight: 1 },
    { sectorId: 'technology', pricedValue: null, pricedWeight: null },
  ],
};

const volatilitySeries: readonly RiskObservation[] = [
  { date: '2026-11-30', volatility: 0.012 },
  { date: '2026-12-01', volatility: 0.013 },
  { date: '2026-12-02', volatility: 0.012 },
  { date: '2026-12-03', volatility: 0.014 },
  { date: '2026-12-04', volatility: 0.013 },
  { date: '2026-12-07', volatility: 0.014 },
  { date: '2026-12-08', volatility: 0.016 },
  { date: '2026-12-09', volatility: 0.015 },
  { date: '2026-12-10', volatility: 0.017 },
  { date: '2026-12-11', volatility: 0.018 },
];

function volatilityWindows(portfolioId: string): readonly VolatilityWindow[] {
  const covered = portfolioId === 'energy-income';
  const partial = portfolioId === 'growth' ? 2 : 0;
  const through = partial ? '2026-12-04' : '2026-12-11';
  const returnBasis = 'Daily close-to-close percentage returns';
  const latestValue = covered ? volatilitySeries.at(-1)?.volatility ?? null : null;
  return [
    {
      id: '5-sessions', label: '5 trading sessions', from: partial ? '2026-11-30' : '2026-12-07', through,
      expectedReturns: 5, availableReturns: covered ? 5 : partial,
      latestValue, returnBasis, points: covered ? volatilitySeries.slice(-5) : [],
    },
    {
      id: '10-sessions', label: '10 trading sessions', from: partial ? '2026-11-23' : '2026-11-30', through,
      expectedReturns: 10, availableReturns: covered ? 10 : partial,
      latestValue, returnBasis, points: covered ? volatilitySeries : [],
    },
  ];
}

function sampleSnapshot(portfolio: PreviewPortfolio, taxonomy: readonly RelevanceSector[]): PortfolioRiskSnapshot {
  const positions = portfolio.holdings.map(holding => {
    const price = quotePrices[holding.assetId];
    const hasValuation = price !== undefined && holding.valuePkr !== null;
    return {
      holding,
      sectorId: taxonomy.find(sector => sector.assetIds.includes(holding.assetId))?.id ?? null,
      pricedWeight: hasValuation ? pricedWeights[holding.assetId] ?? null : null,
      quote: hasValuation ? {
        assetId: holding.assetId, price, currency: portfolio.baseCurrency, asOf: portfolio.holdingsAsOf,
        source, isDemo: true, isStale: portfolio.freshness === 'stale',
      } : null,
    };
  });
  const complete = portfolio.id === 'energy-income' && positions.length === 3 && pricedCoverage(positions) === 3;
  const assessedAt = portfolio.holdingsAsOf;
  const volatility = volatilityWindows(complete ? portfolio.id : portfolio.id === 'growth' ? 'growth' : '');
  const pricedValue = complete ? '1000000.00' : portfolio.id === 'growth' && pricedCoverage(positions) === 1 ? '175000.00' : null;
  return {
    portfolio, positions, source, pricedValue, sectors: pricedValue ? sectorFixtures[portfolio.id] ?? [] : [], assessedAt, volatility,
    indicators: [
      {
        id: 'pricing', name: 'Pricing coverage', kind: 'Snapshot characteristic', value: `${pricedCoverage(positions)} of ${positions.length} holdings`,
        definition: 'Holdings with a synthetic closing price and a PKR valuation in this snapshot.',
        dependency: 'M2 holding identities and sample end-of-day price and valuation records.', assessedAt,
      },
      {
        id: 'single-holding', name: 'Largest holding share', kind: 'Snapshot characteristic', value: complete ? formatRelevancePercent(0.576) : null,
        definition: 'Largest holding as a share of portfolio value when every holding is priced.',
        dependency: 'Complete portfolio pricing. The Growth snapshot has an unpriced position.', assessedAt,
      },
      {
        id: 'daily-volatility', name: 'Latest simulated daily volatility', kind: 'Simulated indicator', value: complete ? formatRelevancePercent(volatility[0]?.latestValue ?? null) : null,
        definition: 'Most recent point in the preset series illustrating variation in daily close-to-close percentage returns.',
        dependency: 'A consistent series of portfolio closes and at least five usable daily returns for the short display window.', assessedAt,
        confidence: null,
      },
    ],
  };
}

export function createRiskFixtureAdapter(relevance: RelevanceAdapter, market: FoundationDataAdapter): RiskAdapter {
  return {
    async loadRisk(ownerId) {
      const [data, example] = await Promise.all([relevance.loadRelevance(ownerId), market.load()]);
      const hasOgdcExample = example.mode === 'synthetic' && example.status === 'ready' && example.series.length > 0
        && example.assets.some(asset => asset.id === 'fixture-ogdc' && asset.symbol === 'OGDC');
      return {
        snapshots: ownedPortfolios(data, ownerId).map(portfolio => sampleSnapshot(portfolio, data.sectors)),
        taxonomy: data.sectors,
        relevance: { analyses: data.analyses, evidence: data.evidence },
        marketExample: hasOgdcExample ? { assetId: 'OGDC', href: '/modules/preview', asOf: example.asOf } : null,
      };
    },
  };
}
