import { isPricedPosition, type PortfolioRiskSnapshot, type RiskDataset, type RiskPosition } from '../risk/model';

export interface ScenarioAssumption {
  readonly scope: 'market' | 'sector' | 'asset';
  readonly target: string;
  readonly unit: 'percent' | 'price';
  readonly value: string;
}

export interface ScenarioExposure {
  readonly id: string;
  readonly valuePkr: string;
  readonly weight: number;
}

// The original baseline and assumptions travel with the result for future consumers such as M12.
export interface ScenarioResult {
  readonly id: string;
  readonly name: string;
  readonly baseline: PortfolioRiskSnapshot;
  readonly assumptions: readonly ScenarioAssumption[];
  readonly status: 'pending' | 'completed' | 'failed' | 'unavailable';
  readonly generatedAt: string | null;
  readonly source: string;
  readonly warning: string | null;
  readonly outcome: {
    readonly valuePkr: string;
    readonly assets: readonly ScenarioExposure[];
    readonly sectors: readonly ScenarioExposure[];
  } | null;
}

export interface ScenarioDataset extends RiskDataset {
  readonly scenarios: readonly ScenarioResult[];
}

export interface ScenarioAdapter {
  load(ownerId: string): Promise<ScenarioDataset>;
  simulate(ownerId: string, request: Pick<ScenarioResult, 'id' | 'name' | 'baseline' | 'assumptions'>): Promise<ScenarioResult>;
}

export function affectedPositions(baseline: PortfolioRiskSnapshot, assumption: ScenarioAssumption): readonly RiskPosition[] {
  if (assumption.scope === 'market') return baseline.positions;
  return baseline.positions.filter(position => assumption.scope === 'sector'
    ? position.sectorId === assumption.target : position.holding.assetId === assumption.target);
}

export function validateAssumptions(baseline: PortfolioRiskSnapshot, assumptions: readonly ScenarioAssumption[]): string[] {
  if (!assumptions.length) return ['Add at least one assumption.'];
  const errors: string[] = [];
  const used = new Set<string>();
  assumptions.forEach((assumption, index) => {
    const label = 'Assumption ' + (index + 1);
    const value = Number(assumption.value);
    if (!/^-?\d{1,8}(?:\.\d{1,2})?$/.test(assumption.value)
      || (assumption.unit === 'price' ? value < 0 || value > 100000 : value < -100 || value > 100)) {
      errors.push(label + ' has a value outside the permitted format or range.');
    }
    if (assumption.unit === 'price' && assumption.scope !== 'asset') {
      errors.push(label + ' requires an asset for a PKR price.');
    }
    const positions = affectedPositions(baseline, assumption);
    if (!positions.length) errors.push(label + ' must target a holding or sector in the selected portfolio.');
    for (const { holding } of positions) {
      if (used.has(holding.assetId)) errors.push('Overlapping assumptions for ' + holding.symbol + '. Use one assumption per affected holding.');
      used.add(holding.assetId);
    }
  });
  return errors;
}

export function pricingWarning(baseline: PortfolioRiskSnapshot) {
  if (!baseline.positions.length || baseline.pricedValue === null) return 'Baseline valuation unavailable.';
  const missing = baseline.positions.filter(position => !isPricedPosition(position));
  if (missing.length) return 'Partially priced baseline. Missing prices for ' + missing.map(({ holding }) => holding.symbol).join(', ') + '.';
  return baseline.portfolio.freshness === 'stale' || baseline.positions.some(row => row.quote?.isStale)
    ? 'Baseline prices are stale.' : null;
}
