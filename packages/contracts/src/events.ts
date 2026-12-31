import type { NewsAsset } from './news.js';

export type EventType = 'Sector development' | 'Company development' | 'Market activity' | 'Monetary policy' | 'Development finance' | 'Public announcement'
  | 'Earnings and financial results' | 'Dividends' | 'Corporate developments'
  | 'Regulatory developments' | 'Economic developments';
export type EventStatus = 'identified' | 'conflicting' | 'insufficient' | 'failed';
export type SignificanceLevel = 'Low' | 'Moderate' | 'High';

export type EvidenceKind = 'article' | 'signal' | 'observation';

export interface EventEvidenceRef {
  readonly kind: EvidenceKind;
  readonly id: string;
  readonly excerpt?: string;
  /** UTF-16 offsets in the canonical title or summary. End is exclusive. */
  readonly trigger?: { field: 'title' | 'summary'; start: number; end: number };
}

export interface EventClassification {
  readonly label: EventType;
  readonly confidence: number | null;
  readonly method: string;
  readonly version: string;
}

export interface EventEntity {
  readonly id: string;
  readonly name: string;
  readonly kind: 'Company' | 'Asset' | 'Organization' | 'Economic' | 'Sector';
  readonly status: 'resolved' | 'ambiguous' | 'unresolved';
  readonly assetId: string | null;
  readonly candidateAssetIds: readonly string[];
  readonly note: string | null;
}

export interface SignificanceFactor {
  readonly name: 'Source quality' | 'Corroboration' | 'Event category' | 'Magnitude' | 'Available evidence' | 'Scope' | 'Sentiment' | 'Market activity';
  readonly assessment: string | null;
  readonly evidence: readonly EventEvidenceRef[];
}

export interface EventSignificance {
  readonly level: SignificanceLevel | null;
  readonly score: number | null;
  readonly confidence: number | null;
  readonly version: string;
  readonly assessedAt: string | null;
  readonly note: string | null;
  readonly factors: readonly SignificanceFactor[];
}

export interface DetectedEvent {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  /** Date of a referenced document or decision, distinct from publication and occurrence. */
  readonly referenceDate?: string;
  readonly occurredAt: string | null;
  readonly detectedAt: string;
  readonly confidence: number | null;
  readonly status: EventStatus;
  readonly statusNote: string | null;
  readonly classifications: readonly EventClassification[];
  readonly assetIds: readonly string[];
  readonly entityIds: readonly string[];
  readonly mentions?: readonly { entityId: string; start: number; end: number; field: 'title' | 'summary' }[];
  readonly evidence: readonly EventEvidenceRef[];
  readonly significance: EventSignificance;
}

export interface EventRelation {
  readonly fromEventId: string;
  readonly toEventId: string;
  readonly type: 'Same development' | 'Shared entity' | 'Temporal development';
  readonly confidence: number;
  readonly note: string;
  readonly evidence: readonly EventEvidenceRef[];
}

export interface EventSignalEvidence {
  readonly id: string;
  readonly kind: 'sentiment' | 'anomaly' | 'trend';
  readonly title: string;
  readonly observedAt: string;
  readonly articleIds: readonly string[];
  readonly href: string;
}

export interface MarketObservationEvidence {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly href: string;
  readonly observedAt: string;
  readonly assetId: string;
  readonly value: number | null;
  readonly unit: string;
}

export interface EventDataset {
  readonly synthetic?: boolean;
  readonly events: readonly DetectedEvent[];
  readonly assets: readonly NewsAsset[];
  readonly articles: readonly {
    id: string; canonicalId: string; title: string; source: string; publishedAt: string | null; href: string;
  }[];
  readonly signals: readonly EventSignalEvidence[];
  readonly observations: readonly MarketObservationEvidence[];
  readonly entities: readonly EventEntity[];
  readonly relations: readonly EventRelation[];
}
