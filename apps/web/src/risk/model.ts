import type { Quote } from '@ifms/contracts';
import { matchHoldings, type EventRelevance, type PreviewHolding, type PreviewPortfolio, type RelevanceDataset, type RelevanceSector } from '../relevance/model';

export interface RiskPosition {
  readonly holding: PreviewHolding;
  readonly sectorId: string | null;
  readonly quote: Pick<Quote, 'assetId' | 'price' | 'currency' | 'asOf' | 'source' | 'isDemo' | 'isStale'> | null;
  readonly pricedWeight: number | null;
}

export interface SectorExposure {
  readonly sectorId: string;
  readonly pricedValue: string | null;
  readonly pricedWeight: number | null;
}

export interface RiskObservation {
  readonly date: string;
  readonly volatility: number;
}

export interface VolatilityWindow {
  readonly id: string;
  readonly label: string;
  readonly from: string;
  readonly through: string;
  readonly expectedReturns: number;
  readonly availableReturns: number;
  readonly latestValue: number | null;
  readonly returnBasis: string;
  readonly points: readonly RiskObservation[];
}

export interface RiskIndicator {
  readonly id: string;
  readonly name: string;
  readonly kind: 'Snapshot characteristic' | 'Simulated indicator';
  readonly value: string | null;
  readonly definition: string;
  readonly dependency: string;
  readonly assessedAt: string;
  readonly confidence?: number | null;
}

// Scenario previews can use this baseline with the intact account and valuation provenance.
export interface PortfolioRiskSnapshot {
  readonly portfolio: PreviewPortfolio;
  readonly assessedAt: string;
  readonly source: string;
  readonly pricedValue: string | null;
  readonly positions: readonly RiskPosition[];
  readonly sectors: readonly SectorExposure[];
  readonly volatility: readonly VolatilityWindow[];
  readonly indicators: readonly RiskIndicator[];
}

export interface RiskDataset {
  readonly snapshots: readonly PortfolioRiskSnapshot[];
  readonly taxonomy: readonly RelevanceSector[];
  readonly relevance: Pick<RelevanceDataset, 'analyses' | 'evidence'>;
  readonly marketExample: { readonly assetId: string; readonly href: string; readonly asOf: string } | null;
}

export interface RiskAdapter {
  loadRisk(ownerId: string): Promise<RiskDataset>;
}

export function ownedRiskSnapshots(data: RiskDataset, ownerId: string) {
  return data.snapshots.filter(({ portfolio }) => portfolio.ownerId === ownerId);
}

export function filterRiskPositions(positions: readonly RiskPosition[], assetId: string, sectorId: string) {
  return positions.filter(position =>
    (!assetId || position.holding.assetId === assetId) && (!sectorId || position.sectorId === sectorId));
}

export function eventExposures(snapshot: PortfolioRiskSnapshot, analyses: readonly EventRelevance[], positions: readonly RiskPosition[], eventId: string) {
  const assetIds = new Set(positions.map(position => position.holding.assetId));
  return analyses.flatMap(analysis => {
    if (eventId && analysis.event.id !== eventId) return [];
    const matches = matchHoldings(snapshot.portfolio, analysis.mappings).filter(({ holding }) => assetIds.has(holding.assetId));
    return matches.length ? [{ event: analysis.event, matches }] : [];
  });
}

export function pricedCoverage(positions: readonly RiskPosition[]) {
  return positions.filter(isPricedPosition).length;
}

export function isPricedPosition(position: RiskPosition): position is RiskPosition & {
  quote: NonNullable<RiskPosition['quote']>;
  holding: PreviewHolding & { valuePkr: string };
} {
  return position.quote !== null && position.holding.valuePkr !== null;
}
