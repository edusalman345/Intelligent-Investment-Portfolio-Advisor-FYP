import type { DetectedEvent, EventDataset, EventStatus } from '@ifms/contracts';
export type { EventType, EventStatus, SignificanceLevel, EvidenceKind, EventEvidenceRef, EventClassification, EventEntity, SignificanceFactor, EventSignificance, DetectedEvent, EventRelation, EventSignalEvidence, MarketObservationEvidence, EventDataset } from '@ifms/contracts';

export function eventFeedLabel(dataset: EventDataset) {
  if (dataset.synthetic !== false) return 'Synthetic data';
  return dataset.articles.some(item => item.id.startsWith('uk-')) ? 'Pakistan public sources' : 'World Bank archive';
}

export const eventTypes = ['Sector development', 'Company development', 'Market activity', 'Monetary policy', 'Development finance', 'Public announcement'] as const;
export const eventStatusLabels: Record<EventStatus, string> = {
  identified: 'Identified',
  conflicting: 'Conflicting evidence',
  insufficient: 'Insufficient data',
  failed: 'Failed',
};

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
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value + ' PKT (time unavailable)';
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
