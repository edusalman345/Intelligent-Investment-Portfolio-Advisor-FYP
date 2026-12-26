import { eventDetailsPath, type DetectedEvent, type EventDataset } from '../events/model';
import { loadMemory, type MemoryDataset } from '../memory/model';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';
import { ownedPortfolios, relevanceScore, type PortfolioRelevanceScore, type RelevanceDataset } from '../relevance/model';

export const alertPriorities = ['High', 'Medium', 'Low', 'Unavailable'] as const;
export const alertCategories = ['Portfolio exposure', 'Market activity', 'Monitored event', 'Company watch'] as const;
export type AlertPriority = typeof alertPriorities[number];
export type AlertCategory = typeof alertCategories[number];
export type AlertStatus = 'unread' | 'read' | 'dismissed';
type EvidenceStatus = 'Available' | 'Conflicting' | 'Stale' | 'Insufficient';

export interface AlertReference {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly module: 'M4' | 'M5' | 'M6' | 'M7' | 'M11';
}

interface AlertTarget {
  readonly kind: 'portfolio' | 'watchlist' | 'monitor';
  readonly id: string;
  readonly name: string;
  readonly availability: 'available' | 'archived' | 'unavailable';
  readonly href: string | null;
}

export interface PreviewAlert {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly category: AlertCategory;
  readonly priority: AlertPriority;
  readonly generatedAt: string;
  readonly status: AlertStatus;
  readonly readAt: string | null;
  readonly dismissedAt: string | null;
  readonly assetIds: readonly string[];
  readonly target: AlertTarget;
  readonly event: DetectedEvent;
  readonly priorityRationale: string;
  readonly priorityFactors: readonly string[];
  readonly observations: readonly string[];
  readonly analysis: readonly string[];
  readonly limitations: readonly string[];
  readonly evidenceStatus: EvidenceStatus;
  readonly references: readonly AlertReference[];
  readonly portfolioRelevance: PortfolioRelevanceScore | null;
}

export interface AlertDataset {
  readonly ownerId: string;
  readonly alerts: readonly PreviewAlert[];
  readonly evidence: EventDataset;
}

interface AlertFixture extends Pick<PreviewAlert, 'id' | 'title' | 'category' | 'priority' | 'generatedAt'
  | 'readAt' | 'dismissedAt' | 'priorityRationale' | 'priorityFactors' | 'analysis' | 'limitations' | 'evidenceStatus'> {
  readonly eventId: string;
  readonly target: Pick<AlertTarget, 'kind' | 'id'> & { readonly historical?: 'archived' | 'unavailable'; readonly name?: string };
  readonly relatedMonitorId?: string;
}

const fixtures: readonly AlertFixture[] = [
  {
    id: 'energy-exposure', title: 'Energy briefing relevant to Sample Energy & Income', category: 'Portfolio exposure',
    priority: 'High', generatedAt: '2026-12-13T08:00:00Z', readAt: null, dismissedAt: null,
    eventId: 'energy-briefing', target: { kind: 'portfolio', id: 'energy-income' }, relatedMonitorId: 'sample-energy-follow-up',
    priorityRationale: 'The sample queue puts this briefing near the top because two holdings are connected to the source and an owner-scoped assessment is available.',
    priorityFactors: ['Two holdings in the sample snapshot', 'Moderate M6 significance', 'Available M7 portfolio assessment'],
    analysis: ['The M7 assessment maps PSO directly and OGDC indirectly. Its portfolio score applies to this sample holdings snapshot.'],
    limitations: ['The briefing explores hypothetical import costs. The wire report repeats the briefing, and the evidence provides no measured cost change or equity-price direction.'],
    evidenceStatus: 'Available',
  },
  {
    id: 'pso-watchlist-volume', title: 'PSO volume above the sample baseline', category: 'Market activity',
    priority: 'High', generatedAt: '2026-12-12T08:30:00Z', readAt: null, dismissedAt: null,
    eventId: 'pso-volume-observation', target: { kind: 'watchlist', id: 'sample-psx-watchlist', name: 'Sample PSX Watchlist' },
    priorityRationale: 'The sample queue gives the directly matched watchlist issuer the same priority tier as the energy briefing.',
    priorityFactors: ['Direct PSX issuer match', 'One sampled market session', 'Moderate M6 significance'],
    analysis: ['M7 links the volume observation directly to PSO. This example is scoped to a watchlist item, so it has no portfolio relevance score.'],
    limitations: ['The sample covers one session. Evidence for persistence, a price move or a cause is unavailable.'],
    evidenceStatus: 'Available',
  },
  {
    id: 'energy-monitor-review', title: 'Energy follow-up has conflicting evidence', category: 'Monitored event',
    priority: 'Unavailable', generatedAt: '2026-12-13T08:20:00Z', readAt: null, dismissedAt: null,
    eventId: 'energy-wire-review', target: { kind: 'monitor', id: 'sample-energy-follow-up' },
    priorityRationale: 'The preset priority remains unavailable while the follow-up is unconfirmed.',
    priorityFactors: ['One saved monitoring interest', 'Conflicting evidence', 'Unavailable significance and relevance scores'],
    analysis: ['M6 associates the reports with the same development. M7 marks the issuer relationship as uncertain and leaves the score unavailable.'],
    limitations: ['The later publication time indicates possible new coverage. The canonical story group points to repeat coverage of the earlier briefing. A separate event remains unconfirmed.'],
    evidenceStatus: 'Conflicting',
  },
  {
    id: 'cement-freight-review', title: 'Cement freight assumptions for Sample Growth', category: 'Portfolio exposure',
    priority: 'Low', generatedAt: '2026-12-12T07:00:00Z', readAt: '2026-12-12T08:05:00Z', dismissedAt: null,
    eventId: 'cement-freight-note', target: { kind: 'portfolio', id: 'growth' },
    priorityRationale: 'The sample places this contextual item below available holdings assessments because the holdings snapshot is stale and the portfolio score is unavailable.',
    priorityFactors: ['LUCK appears in the historical sample holdings', 'Stale holdings snapshot', 'Unavailable M7 portfolio score'],
    analysis: ['M7 provides a sample LUCK relationship. The portfolio score is unavailable because the input coverage and valuation weights are incomplete.'],
    limitations: ['The note compares assumptions. Current holdings, updated valuation weights and observed freight-cost changes are unavailable in this sample.'],
    evidenceStatus: 'Stale',
  },
  {
    id: 'archived-banking-review', title: 'Archived banking planning alert', category: 'Portfolio exposure',
    priority: 'Medium', generatedAt: '2026-12-12T06:00:00Z', readAt: '2026-12-12T07:00:00Z', dismissedAt: '2026-12-13T09:30:00Z',
    eventId: 'bank-deposit-note',
    target: { kind: 'portfolio', id: 'sample-banking-archive', name: 'Sample Banking Portfolio', historical: 'archived' },
    priorityRationale: 'The history retains the original sample tier selected for a company-tagged planning note.',
    priorityFactors: ['Historical association with HBL', 'Low M6 general significance', 'Archived portfolio context'],
    analysis: ['The M7 company association remains available for the event. An owned portfolio score is unavailable for the archived sample.'],
    limitations: ['The archive preserves the original context label. Current holdings and a portfolio detail link are unavailable. The note reports illustrative deposit assumptions.'],
    evidenceStatus: 'Available',
  },
  {
    id: 'technology-dispatch-review', title: 'Technology dispatch needs more evidence', category: 'Company watch',
    priority: 'Unavailable', generatedAt: '2026-12-10T08:00:00Z', readAt: '2026-12-10T09:00:00Z', dismissedAt: null,
    eventId: 'technology-dispatch',
    target: { kind: 'portfolio', id: 'sample-retired-research', name: 'Sample Research Portfolio', historical: 'unavailable' },
    priorityRationale: 'The event timing, issuer association and historical portfolio are insufficient for a preset assessment.',
    priorityFactors: ['Unverified publication time', 'Ambiguous issuer candidate', 'Unavailable historical portfolio'],
    analysis: ['M6 leaves the issuer unresolved and M7 records SYS as a candidate with no confidence or score.'],
    limitations: ['The sample dispatch lacks a publication date. The candidate ticker does not identify an affected company, and historical holdings are unavailable.'],
    evidenceStatus: 'Insufficient',
  },
];

function relevancePath(eventId: string, portfolioId?: string, section = 'assets') {
  return `/relevance/${section}?${new URLSearchParams(portfolioId ? { event: eventId, portfolio: portfolioId } : { event: eventId })}`;
}

function monitorTarget(memory: MemoryDataset, ownerId: string, id: string): AlertTarget | null {
  const monitor = memory.monitors.find(item => item.ownerId === ownerId && item.id === id);
  return monitor ? {
    kind: 'monitor', id, name: monitor.name, availability: 'available',
    href: `/monitoring/timeline?${new URLSearchParams({ item: id })}`,
  } : null;
}

function alertTarget(fixture: AlertFixture, memory: MemoryDataset, relevance: RelevanceDataset, ownerId: string): AlertTarget | null {
  const { kind, id, name, historical } = fixture.target;
  if (kind === 'monitor') return monitorTarget(memory, ownerId, id);
  if (kind === 'watchlist' && name) return { kind, id, name, availability: 'available', href: null };
  if (historical && name) return { kind, id, name, availability: historical, href: null };
  const portfolio = ownedPortfolios(relevance, ownerId).find(item => item.id === id);
  return portfolio ? {
    kind: 'portfolio', id, name: portfolio.name, availability: 'available',
    href: relevancePath(fixture.eventId, id, 'portfolio'),
  } : null;
}

function articleReferences(evidence: EventDataset, event: DetectedEvent): readonly AlertReference[] {
  const canonicalIds = new Set(event.evidence.flatMap(ref => {
    if (ref.kind !== 'article') return [];
    const article = evidence.articles.find(item => item.id === ref.id);
    return article ? [article.canonicalId] : [];
  }));
  return evidence.articles.filter(article => canonicalIds.has(article.id))
    .map(article => ({ id: article.id, label: article.title, href: article.href, module: 'M5' }));
}

function alertReferences(
  fixture: AlertFixture,
  event: DetectedEvent,
  target: AlertTarget,
  memory: MemoryDataset,
  relevance: RelevanceDataset,
  score: PortfolioRelevanceScore | null,
  ownerId: string,
): readonly AlertReference[] {
  const evidence = memory.evidence;
  const references: AlertReference[] = [
    { id: event.id, label: event.title, href: eventDetailsPath(event.id), module: 'M6' },
    ...articleReferences(evidence, event),
  ];
  const analysis = relevance.analyses.find(item => item.event.id === event.id);
  if (analysis?.mappings.length) references.push({
    id: event.id,
    label: score ? 'Sample portfolio relevance assessment' : 'Sample asset relationship',
    href: score ? relevancePath(event.id, score.portfolioId, 'scores') : relevancePath(event.id),
    module: 'M7',
  });
  const monitor = fixture.relatedMonitorId ? monitorTarget(memory, ownerId, fixture.relatedMonitorId)
    : target.kind === 'monitor' ? target : null;
  if (monitor?.href) references.push({ id: monitor.id, label: monitor.name, href: monitor.href, module: 'M11' });
  for (const ref of event.evidence) {
    if (ref.kind === 'article') continue;
    const item = ref.kind === 'signal' ? evidence.signals.find(signal => signal.id === ref.id)
      : evidence.observations.find(observation => observation.id === ref.id);
    if (item) references.push({ id: item.id, label: item.title, href: item.href, module: 'M4' });
  }
  return references;
}

export async function loadAlerts(ownerId: string): Promise<AlertDataset> {
  if (!ownerId) throw new Error('A signed-in preview viewer is required.');
  const memory = await loadMemory(ownerId);
  const relevance = await createRelevanceFixtureAdapter({ loadEvents: async () => memory.evidence }).loadRelevance(ownerId);
  const alerts = fixtures.flatMap<PreviewAlert>(fixture => {
    const event = memory.evidence.events.find(item => item.id === fixture.eventId);
    const target = alertTarget(fixture, memory, relevance, ownerId);
    if (!event || !target) return [];
    const score = target.kind === 'portfolio' && target.availability === 'available'
      ? relevanceScore(relevance, ownerId, target.id, event.id) ?? null : null;
    const { eventId: _eventId, relatedMonitorId: _relatedMonitorId, ...properties } = fixture;
    return [{
      ...properties, ownerId, target, event, assetIds: event.assetIds,
      status: fixture.dismissedAt ? 'dismissed' : fixture.readAt ? 'read' : 'unread',
      observations: [event.summary],
      references: alertReferences(fixture, event, target, memory, relevance, score, ownerId),
      portfolioRelevance: score,
    }];
  });
  return { ownerId, alerts, evidence: memory.evidence };
}

export interface AlertFilters {
  readonly priority?: AlertPriority | '';
  readonly category?: AlertCategory | '';
  readonly portfolioId?: string;
  readonly status?: AlertStatus | '';
}

export function filterAlerts(
  alerts: readonly PreviewAlert[],
  ownerId: string,
  filters: AlertFilters = {},
  order: 'priority' | 'recent' = 'priority',
): PreviewAlert[] {
  if (!ownerId) return [];
  return alerts.filter(alert => alert.ownerId === ownerId
    && (!filters.priority || alert.priority === filters.priority)
    && (!filters.category || alert.category === filters.category)
    && (!filters.portfolioId || (alert.target.kind === 'portfolio' && alert.target.id === filters.portfolioId))
    && (!filters.status || alert.status === filters.status))
    .sort((a, b) => {
      const tier = order === 'priority' ? alertPriorities.indexOf(a.priority) - alertPriorities.indexOf(b.priority) : 0;
      return tier || Date.parse(b.generatedAt) - Date.parse(a.generatedAt) || a.id.localeCompare(b.id);
    });
}

export function updateAlertStatus(
  alerts: readonly PreviewAlert[],
  ownerId: string,
  id: string,
  status: 'read' | 'dismissed',
  now = new Date().toISOString(),
): readonly PreviewAlert[] {
  const changedAt = Date.parse(now);
  if (!ownerId || !Number.isFinite(changedAt)) return alerts;
  return alerts.map(alert => {
    if (alert.id !== id || alert.ownerId !== ownerId || alert.status === 'dismissed' || alert.status === status) return alert;
    if (changedAt < Date.parse(alert.readAt ?? alert.generatedAt)) return alert;
    const timestamp = new Date(changedAt).toISOString();
    return status === 'read' ? { ...alert, status, readAt: timestamp } : { ...alert, status, dismissedAt: timestamp };
  });
}

const responses = [
  {
    question: 'Why is the energy alert high priority?',
    alternative: 'Explain the high priority energy alert',
    alertId: 'energy-exposure',
    requiredModules: ['M5', 'M6', 'M7'],
    needsPortfolioAssessment: true,
    status: 'answered',
    text: 'The sample alert links two holdings, PSO and OGDC, to an import-cost briefing. M6 records moderate general significance and M7 provides an assessment for Sample Energy & Income. The queue assigns High as a preset priority. The briefing describes assumptions, and the sample provides no measured cost change.',
  },
  {
    question: 'What did the PSO volume observation show?',
    alternative: 'Explain the PSO volume alert',
    alertId: 'pso-watchlist-volume',
    requiredModules: ['M4', 'M6'],
    needsPortfolioAssessment: false,
    status: 'answered',
    text: 'The synthetic PSX observation shows one PSO session with trading volume above its sample baseline. It matched the sample watchlist issuer directly. Additional sessions, a price effect and the cause are unavailable in this example.',
  },
  {
    question: 'Did the energy follow-up confirm a new event?',
    alternative: 'Was the energy follow-up a new event',
    alertId: 'energy-monitor-review',
    requiredModules: ['M5', 'M6', 'M11'],
    needsPortfolioAssessment: false,
    status: 'insufficient',
    text: 'The evidence cannot establish a separate event. The wire item was published later, but M5 groups it with the original briefing and M6 marks the follow-up as conflicting. The sample monitor retains the topic for review.',
  },
  {
    question: 'Can the technology dispatch be linked to SYS?',
    alternative: 'What does the technology dispatch establish',
    alertId: 'technology-dispatch-review',
    requiredModules: ['M5', 'M6', 'M7'],
    needsPortfolioAssessment: false,
    status: 'insufficient',
    text: 'SYS is only a candidate association. The dispatch lacks a verified publication date and a clear issuer reference, so the alert cannot establish a link or an affected holding.',
  },
] as const;

export const assistantQuestions: readonly string[] = responses.map(item => item.question);
export const assistantConversations = [
  { id: 'sample-energy-conversation', title: 'Energy alert context', question: responses[0].question },
  { id: 'sample-volume-conversation', title: 'PSO trading activity', question: responses[1].question },
] as const;

export interface AssistantAnswer {
  readonly text: string;
  readonly citations: readonly AlertReference[];
  readonly status: 'answered' | 'insufficient' | 'unsupported';
}

function normalizeQuestion(question: string): string {
  return question.toLowerCase().trim().replace(/[?!.]+$/, '').trimEnd().replace(/\s+/g, ' ');
}

export function answerQuestion(data: AlertDataset, ownerId: string, prompt: string): AssistantAnswer {
  if (!ownerId || data.ownerId !== ownerId) {
    return { status: 'insufficient', text: 'Sample evidence is unavailable for this signed-in viewer.', citations: [] };
  }
  const question = normalizeQuestion(prompt);
  const response = responses.find(item => [item.question, item.alternative].some(value => normalizeQuestion(value) === question));
  if (!response) return {
    status: 'unsupported',
    text: 'This scripted preview can answer the listed sample questions about saved alerts and their evidence.',
    citations: [],
  };
  const alert = data.alerts.find(item => item.id === response.alertId && item.ownerId === ownerId);
  if (!alert || !response.requiredModules.every(module => alert.references.some(reference => reference.module === module))
    || (response.needsPortfolioAssessment && alert.portfolioRelevance?.score == null)) return {
    status: 'insufficient',
    text: 'Required sample evidence is unavailable for this question.',
    citations: [],
  };
  return { status: response.status, text: response.text, citations: alert.references };
}
