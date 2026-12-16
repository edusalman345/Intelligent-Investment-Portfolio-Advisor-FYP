import { createEventFixtureAdapter } from '../events/fixtures';
import type { DetectedEvent, EventDataset, EventEvidenceRef } from '../events/model';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';

export const eventMonitorStatusLabels = {
  scheduled: 'Scheduled',
  postponed: 'Postponed',
  completed: 'Completed',
} as const;

export const eventPreferenceLabels = {
  developments: 'Related developments',
  'date-changes': 'Date changes',
} as const;

export const monitorLimits = { name: 100, keyword: 60, notes: 300 } as const;

export type EventMonitorStatus = keyof typeof eventMonitorStatusLabels;
export type EventPreference = keyof typeof eventPreferenceLabels;

interface MonitorBase {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly notes: string;
  readonly createdAt: string;
}

export type Monitor = MonitorBase & (
  | { readonly kind: 'event'; readonly eventId: string | null; readonly targetDate: string | null;
    readonly status: EventMonitorStatus; readonly preference: EventPreference }
  | { readonly kind: 'company'; readonly assetId: string; readonly status: 'active' }
  | { readonly kind: 'topic'; readonly keyword: string; readonly status: 'active' }
);

export type MonitorDraft =
  | { kind: 'event'; name: string; eventId: string; targetDate: string; notes: string;
    status: EventMonitorStatus; preference: EventPreference }
  | { kind: 'company'; assetId: string; notes: string }
  | { kind: 'topic'; keyword: string; notes: string };

export interface MemoryDataset {
  readonly evidence: EventDataset;
  readonly monitors: readonly Monitor[];
  readonly relevanceEventIds: readonly string[];
}

export interface TimelineEntry {
  readonly event: DetectedEvent;
  readonly happenedAt: string;
  readonly basis: 'Occurred' | 'Detected';
  readonly relationship: string;
  readonly evidence: readonly EventEvidenceRef[];
  readonly duplicateCoverage: number;
  readonly relevanceHref: string | null;
}

export interface EmergingTheme {
  readonly id: string;
  readonly title: string;
  readonly status: 'candidate' | 'limited';
  readonly firstSeen: string;
  readonly lastSeen: string;
  readonly newsCount: number;
  readonly marketCount: number;
  readonly monitorNames: readonly string[];
  readonly entries: readonly TimelineEntry[];
}

function sampleMonitors(ownerId: string): readonly Monitor[] {
  const shared = { ownerId, createdAt: '2026-12-13T07:00:00Z' };
  return [
    {
      ...shared, id: 'sample-energy-follow-up', kind: 'event', name: 'Sample energy briefing follow-up',
      eventId: 'energy-briefing', targetDate: '2027-01-12', status: 'scheduled', preference: 'developments',
      notes: 'Look for an updated briefing on fuel import costs.',
    },
    {
      ...shared, id: 'sample-policy-statement', kind: 'event', name: 'Sample policy statement',
      eventId: null, targetDate: null, status: 'postponed', preference: 'date-changes',
      notes: 'The previous sample date was postponed. The revised date is unknown.',
    },
    {
      ...shared, id: 'sample-pso', kind: 'company', name: 'Pakistan State Oil Company Limited',
      assetId: 'PSO', status: 'active', notes: '',
    },
    {
      ...shared, id: 'sample-import-costs', kind: 'topic', name: 'Energy import costs',
      keyword: 'import costs', status: 'active', notes: '',
    },
  ];
}

export async function loadMemory(ownerId: string): Promise<MemoryDataset> {
  if (!ownerId) throw new Error('A signed-in preview viewer is required.');
  const events = createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter()));
  const { evidence, analyses } = await createRelevanceFixtureAdapter(events).loadRelevance(ownerId);
  return {
    evidence,
    monitors: sampleMonitors(ownerId),
    relevanceEventIds: analyses.filter(analysis => analysis.mappings.length > 0).map(({ event }) => event.id),
  };
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function phraseMatches(value: string, phrase: string): boolean {
  return phrase.length > 0 && ` ${normalize(value)} `.includes(` ${phrase} `);
}

const broadKeywords = new Set(['finance', 'financial', 'market', 'markets', 'news', 'stocks']);

function validCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value && !value.startsWith('0000-');
}

export function monitorableEvents(data: MemoryDataset): readonly DetectedEvent[] {
  return data.evidence.events.filter(event => event.status !== 'failed' && event.evidence.length > 0);
}

type CreateResult = { readonly ok: true; readonly monitor: Monitor } | { readonly ok: false; readonly message: string };

export function createMonitor(
  data: MemoryDataset,
  ownerId: string,
  monitors: readonly Monitor[],
  draft: MonitorDraft,
  now = new Date(),
): CreateResult {
  if (!ownerId) return { ok: false, message: 'Sign in to save a monitor.' };
  const notes = draft.notes.trim();
  if (notes.length > monitorLimits.notes) return { ok: false, message: `Use ${monitorLimits.notes} characters or fewer for notes.` };
  const owned = monitors.filter(monitor => monitor.ownerId === ownerId);
  const common = { ownerId, id: crypto.randomUUID(), notes, createdAt: now.toISOString() };

  if (draft.kind === 'company') {
    const asset = data.evidence.assets.find(item => item.id === draft.assetId);
    if (!asset) return { ok: false, message: 'Choose a company from the PSX sample catalog.' };
    if (owned.some(monitor => monitor.kind === 'company' && monitor.assetId === asset.id)) {
      return { ok: false, message: 'You already monitor this company.' };
    }
    return { ok: true, monitor: { ...common, kind: 'company', name: asset.name, assetId: asset.id, status: 'active' } };
  }

  if (draft.kind === 'topic') {
    const keyword = draft.keyword.trim();
    const phrase = normalize(keyword);
    if (phrase.length < 3 || keyword.length > monitorLimits.keyword || broadKeywords.has(phrase)) {
      return { ok: false, message: `Enter a specific topic or keyword between 3 and ${monitorLimits.keyword} characters.` };
    }
    if (owned.some(monitor => monitor.kind === 'topic' && normalize(monitor.keyword) === phrase)) {
      return { ok: false, message: 'You already monitor this topic.' };
    }
    return { ok: true, monitor: { ...common, kind: 'topic', name: keyword, keyword, status: 'active' } };
  }

  const linked = monitorableEvents(data).find(event => event.id === draft.eventId);
  if (draft.eventId && !linked) return { ok: false, message: 'The selected source event is unavailable.' };
  const name = draft.name.trim() || linked?.title || '';
  if (!name || name.length > monitorLimits.name) return { ok: false, message: `Enter an event name between 1 and ${monitorLimits.name} characters.` };
  if (draft.targetDate && !validCalendarDate(draft.targetDate)) {
    return { ok: false, message: 'Enter a valid calendar date or leave the target date blank.' };
  }
  if (!Object.hasOwn(eventMonitorStatusLabels, draft.status) || !Object.hasOwn(eventPreferenceLabels, draft.preference)) {
    return { ok: false, message: 'Choose a valid status and monitoring preference.' };
  }
  return {
    ok: true,
    monitor: {
      ...common, kind: 'event', name, eventId: linked?.id ?? null, targetDate: draft.targetDate || null,
      status: draft.status, preference: draft.preference,
    },
  };
}

function matchRelationship(data: EventDataset, monitor: Monitor, event: DetectedEvent): string | null {
  if (monitor.kind === 'event') {
    if (monitor.eventId === event.id) return 'Saved source event';
    if (!monitor.eventId || monitor.preference === 'date-changes') return null;
    const relation = data.relations.find(item =>
      (item.fromEventId === monitor.eventId && item.toEventId === event.id)
      || (item.toEventId === monitor.eventId && item.fromEventId === event.id));
    return relation ? `M6 relationship: ${relation.type}` : null;
  }
  if (monitor.kind === 'company') {
    const entity = data.entities.find(item => event.entityIds.includes(item.id)
      && item.status === 'resolved' && item.assetId === monitor.assetId);
    if (entity) return `Resolved company: ${entity.name}`;
    const asset = data.assets.find(item => item.id === monitor.assetId);
    return asset && event.assetIds.includes(asset.id) ? `Catalog asset: PSX:${asset.symbol}` : null;
  }

  const phrase = normalize(monitor.keyword);
  const entity = data.entities.find(item => event.entityIds.includes(item.id)
    && item.status === 'resolved' && phraseMatches(item.name, phrase));
  if (entity) return `Keyword matched the resolved entity “${entity.name}”`;
  if ([event.title, event.summary].some(value => phraseMatches(value, phrase))) {
    return `Keyword “${monitor.keyword}” matched the event text`;
  }
  const article = data.articles.find(item => item.id === item.canonicalId
    && event.evidence.some(ref => ref.kind === 'article' && ref.id === item.id)
    && phraseMatches(item.title, phrase));
  return article ? `Keyword “${monitor.keyword}” matched the source headline` : null;
}

function timelineEntry(data: MemoryDataset, event: DetectedEvent, relationship: string): TimelineEntry {
  let duplicateCoverage = 0;
  const seen = new Set<string>();
  const evidence = event.evidence.flatMap(ref => {
    if (ref.kind !== 'article') return [ref];
    const article = data.evidence.articles.find(item => item.id === ref.id);
    const canonical = article && data.evidence.articles.find(item => item.id === article.canonicalId);
    if (!canonical) return [ref];
    if (article.id !== canonical.id) duplicateCoverage += 1;
    if (seen.has(canonical.id)) return [];
    seen.add(canonical.id);
    return [canonical.id === ref.id ? ref : { kind: 'article' as const, id: canonical.id }];
  });
  return {
    event, relationship, evidence, duplicateCoverage,
    happenedAt: event.occurredAt ?? event.detectedAt,
    basis: event.occurredAt ? 'Occurred' : 'Detected',
    relevanceHref: data.relevanceEventIds.includes(event.id)
      ? `/relevance/assets?${new URLSearchParams({ event: event.id })}` : null,
  };
}

export function monitorTimeline(data: MemoryDataset, monitor: Monitor, ownerId: string): readonly TimelineEntry[] {
  if (!ownerId || monitor.ownerId !== ownerId) return [];
  const matches = monitorableEvents(data).flatMap(event => {
    const relationship = matchRelationship(data.evidence, monitor, event);
    return relationship ? [timelineEntry(data, event, relationship)] : [];
  });
  return matches.filter(({ event }) => !data.evidence.relations.some(relation =>
    relation.type === 'Same development' && relation.toEventId === event.id
    && matches.some(entry => entry.event.id === relation.fromEventId)))
    .sort((first, second) => Date.parse(first.happenedAt) - Date.parse(second.happenedAt));
}

const themeDefinitions: readonly { id: string; title: string; eventIds: readonly string[] }[] = [
  { id: 'energy-import-costs', title: 'Energy import costs and PSO activity', eventIds: ['energy-briefing', 'pso-volume-observation'] },
  { id: 'deposit-planning', title: 'Bank deposit planning', eventIds: ['bank-deposit-note'] },
  { id: 'cement-freight', title: 'Cement freight costs', eventIds: ['cement-freight-note'] },
  { id: 'technology-coverage', title: 'Technology coverage', eventIds: ['technology-dispatch'] },
];

export function emergingThemes(
  data: MemoryDataset,
  monitors: readonly Monitor[],
  ownerId: string,
): readonly EmergingTheme[] {
  if (!ownerId) return [];
  const interests = monitors.filter(monitor => monitor.ownerId === ownerId
    && (monitor.kind !== 'event' || monitor.status !== 'completed'))
    .map(monitor => ({ monitor, matches: monitorTimeline(data, monitor, ownerId) }));

  return themeDefinitions.flatMap<EmergingTheme>(({ id, title, eventIds }) => {
    const matchingInterests = interests.filter(({ matches }) =>
      matches.some(({ event }) => eventIds.includes(event.id)));
    if (!matchingInterests.length) return [];
    const entries = data.evidence.events.filter(event => eventIds.includes(event.id))
      .map(event => timelineEntry(data, event, 'Contributor to the sample theme'))
      .sort((first, second) => Date.parse(first.happenedAt) - Date.parse(second.happenedAt));
    const first = entries[0];
    const last = entries.at(-1);
    if (!first || !last) return [];
    const refs = entries.flatMap(entry => entry.evidence);
    const articles = new Set(refs.filter(ref => ref.kind === 'article'
      && data.evidence.articles.some(article => article.id === ref.id)).map(ref => ref.id));
    const observations = new Set(refs.filter(ref => ref.kind === 'observation'
      && data.evidence.observations.some(observation => observation.id === ref.id)).map(ref => ref.id));
    return [{
      id, title, entries,
      status: articles.size > 0 && observations.size > 0 ? 'candidate' : 'limited',
      firstSeen: first.happenedAt, lastSeen: last.happenedAt,
      newsCount: articles.size, marketCount: observations.size,
      monitorNames: matchingInterests.map(({ monitor }) => monitor.name),
    }];
  });
}
