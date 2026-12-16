import { ownedRiskSnapshots, type PortfolioRiskSnapshot, type RiskAdapter } from '../risk/model';
import { pricingWarning, validateAssumptions, type ScenarioAdapter, type ScenarioAssumption, type ScenarioResult } from './model';

const source = 'IIPA preset scenario fixtures v1';
export const scenarioPresets = {
  market: { scope: 'market', target: '', unit: 'percent', value: '-5' },
  energy: { scope: 'sector', target: 'energy', unit: 'percent', value: '-10' },
  pso: { scope: 'asset', target: 'PSO', unit: 'percent', value: '5' },
  psoPrice: { scope: 'asset', target: 'PSO', unit: 'price', value: '420' },
} as const satisfies Record<string, ScenarioAssumption>;

const exposure = ([id, valuePkr, weight]: [string, string, number]) => ({ id, valuePkr, weight });
const exposures = (rows: [string, string, number][]) => rows.map(exposure);
const outcomes = {
  market: {
    valuePkr: '950000.00',
    assets: exposures([['PSO', '266000.00', 0.28], ['OGDC', '136800.00', 0.144], ['HBL', '547200.00', 0.576]]),
    sectors: exposures([['energy', '402800.00', 0.424], ['banking', '547200.00', 0.576]]),
  },
  energy: {
    valuePkr: '957600.00',
    assets: exposures([['PSO', '252000.00', 0.2632], ['OGDC', '129600.00', 0.1353], ['HBL', '576000.00', 0.6015]]),
    sectors: exposures([['energy', '381600.00', 0.3985], ['banking', '576000.00', 0.6015]]),
  },
  pso: {
    valuePkr: '1014000.00',
    assets: exposures([['PSO', '294000.00', 0.2899], ['OGDC', '144000.00', 0.142], ['HBL', '576000.00', 0.568]]),
    sectors: exposures([['energy', '438000.00', 0.432], ['banking', '576000.00', 0.568]]),
  },
};

function baselineSignature(baseline: PortfolioRiskSnapshot) {
  return JSON.stringify([
    baseline.portfolio.id, baseline.portfolio.holdingsAsOf, baseline.portfolio.baseCurrency, baseline.pricedValue,
    baseline.positions.map(({ holding, sectorId, quote }) =>
      [holding.assetId, holding.quantity, holding.valuePkr, quote?.price, sectorId, quote?.asOf, quote?.currency, quote?.isStale]).sort(),
  ]);
}

const expectedBaseline = JSON.stringify([
  'energy-income', '2026-12-11T10:00:00Z', 'PKR', '1000000.00',
  [
    ['HBL', '2880', '576000.00', '200.00', 'banking', '2026-12-11T10:00:00Z', 'PKR', false],
    ['OGDC', '800', '144000.00', '180.00', 'energy', '2026-12-11T10:00:00Z', 'PKR', false],
    ['PSO', '700', '280000.00', '400.00', 'energy', '2026-12-11T10:00:00Z', 'PKR', false],
  ],
]);

function sampleResult(request: Pick<ScenarioResult, 'id' | 'name' | 'baseline' | 'assumptions'>): ScenarioResult {
  const { baseline, assumptions } = request;
  const assumption = assumptions.length === 1 ? assumptions[0] : undefined;
  const preset = Object.entries(scenarioPresets).find(([, example]) => assumption?.scope === example.scope
    && assumption.target === example.target && assumption.unit === example.unit && Number(assumption.value) === Number(example.value))?.[0];
  const fixture = preset === 'psoPrice' ? 'pso' : preset === 'market' || preset === 'energy' || preset === 'pso' ? preset : undefined;
  const validation = validateAssumptions(baseline, assumptions)[0];
  const warning = validation ?? pricingWarning(baseline)
    ?? (fixture && baselineSignature(baseline) === expectedBaseline ? null : 'No preset result matches these assumptions and this baseline.');
  const outcome = warning === null && fixture ? outcomes[fixture] : null;
  return { ...request, source, generatedAt: '2026-12-16T10:00:00Z', status: validation ? 'failed' : outcome ? 'completed' : 'unavailable', warning, outcome };
}

export function createScenarioAdapter(risk: RiskAdapter): ScenarioAdapter {
  return {
    async load(ownerId) {
      const data = await risk.loadRisk(ownerId);
      const snapshots = ownedRiskSnapshots(data, ownerId);
      const scenarios = snapshots.flatMap(baseline => {
        const result = sampleResult({ id: 'sample-market', name: 'Sample market decline', baseline, assumptions: [scenarioPresets.market] });
        return baseline.portfolio.id === 'energy-income'
          ? [result, sampleResult({ id: 'sample-energy', name: 'Sample energy stress', baseline, assumptions: [scenarioPresets.energy] }),
            { ...result, id: 'sample-failed', name: 'Sample interrupted run', status: 'failed' as const, warning: 'The fixture run was interrupted before a result became available.', outcome: null }]
          : [result];
      });
      return { ...data, snapshots, scenarios };
    },
    async simulate(ownerId, request) {
      const snapshot = ownedRiskSnapshots(await risk.loadRisk(ownerId), ownerId).find(item =>
        baselineSignature(item) === baselineSignature(request.baseline));
      if (request.baseline.portfolio.ownerId !== ownerId || !snapshot) throw new Error('Scenario baseline unavailable.');
      await new Promise(resolve => setTimeout(resolve, 550));
      return sampleResult({ ...request, baseline: snapshot });
    },
  };
}
