import type { ArticleEvidence } from '../foundation/articleEvidence';
import type { Signal } from '../intelligence/model';
import type { NewsAsset } from '../news/model';

export const eventTypes = ['Sector development', 'Company development', 'Market activity'] as const;
export type EventType = (typeof eventTypes)[number];
export type EventStatus = 'identified' | 'conflicting' | 'insufficient' | 'failed';
export type SignificanceLevel = 'Low' | 'Moderate' | 'High';

export const eventStatusLabels: Record<EventStatus, string> = {
  identified: 'Identified',
  conflicting: 'Conflicting evidence',
  insufficient: 'Insufficient data',
  failed: 'Failed',
};

export type EvidenceKind = 'article' | 'signal' | 'observation';

export interface EventEvidenceRef {
  readonly kind: EvidenceKind;
  readonly id: string;
  readonly excerpt?: string;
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
  readonly name: 'Source quality' | 'Corroboration' | 'Event category' | 'Magnitude' | 'Available evidence';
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
  readonly occurredAt: string | null;
  readonly detectedAt: string;
  readonly confidence: number | null;
  readonly status: EventStatus;
  readonly statusNote: string | null;
  readonly classifications: readonly EventClassification[];
  readonly assetIds: readonly string[];
  readonly entityIds: readonly string[];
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

export interface EventSignalEvidence extends Pick<Signal, 'id' | 'kind' | 'title' | 'observedAt' | 'articleIds'> {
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
  readonly events: readonly DetectedEvent[];
  readonly assets: readonly NewsAsset[];
  readonly articles: readonly ArticleEvidence[];
  readonly signals: readonly EventSignalEvidence[];
  readonly observations: readonly MarketObservationEvidence[];
  readonly entities: readonly EventEntity[];
  readonly relations: readonly EventRelation[];
}

export interface EventAdapter {
  loadEvents(): Promise<EventDataset>;
}

export interface EventFilters {
  readonly query?: string;
  readonly type?: string;
  readonly companyId?: string;
  readonly assetId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly significance?: string;
}

const eventTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});
const eventDate = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Karachi',
});

export function formatEventTime(value: string | null): string {
  const time = value === null ? NaN : Date.parse(value);
  return Number.isFinite(time) ? `${eventTime.format(time)} PKT` : 'Unavailable';
}

export function compareEventsByRecency(first: DetectedEvent, second: DetectedEvent): number {
  return Date.parse(second.detectedAt) - Date.parse(first.detectedAt);
}

export function eventDetailsPath(id: string): string {
  return `/events/${encodeURIComponent(id)}`;
}

function occursWithin(event: DetectedEvent, from?: string, to?: string): boolean {
  if (!from && !to) return true;
  const time = event.occurredAt === null ? NaN : Date.parse(event.occurredAt);
  if (!Number.isFinite(time)) return false;
  const localDate = eventDate.format(time);
  return (!from || localDate >= from) && (!to || localDate <= to);
}

export function filterEvents(data: EventDataset, { query, type, companyId, assetId, from, to, significance }: EventFilters): readonly DetectedEvent[] {
  if (from && to && from > to) return [];
  const search = query?.trim().toLowerCase();
  return data.events.filter(event => {
    const labels = event.classifications.map(({ label }) => label);
    if (type && !(labels.length ? labels : ['Unclassified']).some(label => label === type)) return false;
    if (companyId && !event.entityIds.includes(companyId)) return false;
    if (assetId && !event.assetIds.includes(assetId)) return false;
    if (significance && (event.significance.level ?? 'Unassessed') !== significance) return false;
    if (!occursWithin(event, from, to)) return false;
    if (!search) return true;
    const entityNames = data.entities.filter(entity => event.entityIds.includes(entity.id)).map(entity => entity.name);
    const assets = data.assets.filter(asset => event.assetIds.includes(asset.id)).flatMap(asset => [asset.symbol, asset.name]);
    return [event.title, event.summary, ...labels, ...entityNames, ...assets].some(value => value.toLowerCase().includes(search));
  });
}
