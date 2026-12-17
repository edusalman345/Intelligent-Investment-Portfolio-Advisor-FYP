import type { Holding } from '@ifms/contracts';
import type { DetectedEvent, EventDataset, EventEvidenceRef } from '../events/model';

export interface RelevanceSector {
  readonly id: string;
  readonly name: string;
  readonly assetIds: readonly string[];
}

export interface AssetEventMapping {
  readonly id: string;
  readonly assetId: string | null;
  readonly entityId: string | null;
  readonly relationship: 'Direct' | 'Indirect' | 'Uncertain' | 'Unresolved';
  readonly score: number | null;
  readonly confidence: number | null;
  readonly direction?: { readonly label: 'Upward' | 'Downward' | 'Mixed'; readonly measure: string };
  readonly rationale: string;
  readonly evidence: readonly EventEvidenceRef[];
}

export interface SectorImpact {
  readonly sectorId: string;
  readonly direction: 'Upward' | 'Downward' | 'Mixed' | 'Undetermined';
  readonly measure: string;
  readonly confidence: number | null;
  readonly rationale: string;
  readonly evidence: readonly EventEvidenceRef[];
}

export interface HistoricalComparison {
  readonly eventId: string;
  readonly similarity: number;
  readonly rationale: string;
  readonly observation: string;
  readonly limitation: string;
}

export interface EventRelevance {
  readonly event: DetectedEvent;
  readonly mappings: readonly AssetEventMapping[];
  readonly impacts: readonly SectorImpact[];
  readonly comparisons: readonly HistoricalComparison[];
}

export interface PreviewHolding extends Holding {
  readonly valuePkr: string | null;
  readonly weight: number | null;
}

export interface PreviewPortfolio {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly baseCurrency: 'PKR';
  readonly holdingsAsOf: string;
  readonly freshness: 'current' | 'stale';
  readonly holdings: readonly PreviewHolding[];
}

export interface RelevanceFactor {
  readonly name: string;
  readonly assessment: string | null;
  readonly evidence: readonly EventEvidenceRef[];
}

// A versioned, attributable result shape for future alert consumers.
export interface PortfolioRelevanceScore {
  readonly eventId: string;
  readonly portfolioId: string;
  readonly ownerId: string;
  readonly score: number | null;
  readonly confidence: number | null;
  readonly version: string;
  readonly assessedAt: string | null;
  readonly factors: readonly RelevanceFactor[];
}

export interface RelevanceDataset {
  readonly evidence: EventDataset;
  readonly analyses: readonly EventRelevance[];
  readonly sectors: readonly RelevanceSector[];
  readonly portfolios: readonly PreviewPortfolio[];
  readonly scores: readonly PortfolioRelevanceScore[];
}

export interface RelevanceAdapter {
  loadRelevance(ownerId: string): Promise<RelevanceDataset>;
}

export function ownedPortfolios(data: RelevanceDataset, ownerId: string) {
  return data.portfolios.filter(portfolio => portfolio.ownerId === ownerId);
}

export function filterMappings(mappings: readonly AssetEventMapping[], sectors: readonly RelevanceSector[], assetId: string, sectorId: string) {
  const sector = sectors.find(item => item.id === sectorId);
  return mappings.filter(mapping =>
    (!assetId || mapping.assetId === assetId)
    && (!sectorId || Boolean(mapping.assetId && sector?.assetIds.includes(mapping.assetId))));
}

export function filterImpacts(impacts: readonly SectorImpact[], sectors: readonly RelevanceSector[], assetId: string, sectorId: string) {
  return impacts.filter(impact =>
    (!sectorId || impact.sectorId === sectorId)
    && (!assetId || sectors.some(sector => sector.id === impact.sectorId && sector.assetIds.includes(assetId))));
}

// Join stable M2 holding IDs to supported mappings. Allocation values come from the input snapshot.
export function matchHoldings(portfolio: PreviewPortfolio, mappings: readonly AssetEventMapping[]) {
  return portfolio.holdings.flatMap(holding => {
    const mapping = mappings.find(item => item.assetId === holding.assetId
      && (item.relationship === 'Direct' || item.relationship === 'Indirect'));
    return mapping ? [{ holding, mapping }] : [];
  });
}

export function relevanceScore(data: RelevanceDataset, ownerId: string, portfolioId: string, eventId: string) {
  if (!ownedPortfolios(data, ownerId).some(portfolio => portfolio.id === portfolioId)) return undefined;
  return data.scores.find(score => score.eventId === eventId && score.portfolioId === portfolioId && score.ownerId === ownerId);
}

const percent = new Intl.NumberFormat('en-PK', { style: 'percent', maximumFractionDigits: 1 });

export function formatRelevancePercent(value: number | null) {
  return value === null || !Number.isFinite(value) || value < 0 || value > 1 ? 'Unavailable' : percent.format(value);
}
