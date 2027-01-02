import type {
  DetectedEvent, EventEntity, EventEvidenceRef, EventRelation, EventSignificance,
  EventType, NewsArticle, NewsAsset, NewsFeed,
} from '@ifms/contracts';

import { referenceEvent, referenceRelation, withSentiment, type HeadlineScore } from './events-public.js';

export const detectorVersion = 'english-rules-1.5';
type Rule = { topic: string; pattern: RegExp; labels: EventType[]; points: number };
const rules: Rule[] = [
  { topic: 'Public announcement', pattern: /\bissued a financial news update\b/i, labels: ['Public announcement'], points: 15 },
  { topic: 'Project approval', pattern: /\bapproved project financing\b/i, labels: ['Development finance'], points: 25 },
  { topic: 'Dividend', pattern: /\b(?:cash |interim |final )?dividend\b/i, labels: ['Company development'], points: 35 },
  { topic: 'Results', pattern: /\b(?:profit|earnings|loss|revenue)\b/i, labels: ['Company development'], points: 30 },
  { topic: 'Supply', pattern: /\b(?:supply agreement|supply contract)\b/i, labels: ['Company development', 'Sector development'], points: 25 },
  { topic: 'Policy rate', pattern: /\b(?:policy|interest) rate\b/i, labels: ['Monetary policy'], points: 55 },
  { topic: 'Market movement', pattern: /\b(?:trading volume|index|shares)\b/i, labels: ['Market activity'], points: 25 },
  { topic: 'Disclosure', pattern: /\b(?:filing|disclosure|statement)\b/i, labels: [], points: 0 },
];

const assertion = /\b(?:announc(?:ed|es)|report(?:ed|s)|declar(?:ed|es)|rais(?:ed|es)|cut|cuts|held|signed|signs|approv(?:ed|es)|issued|filed|rose|fell|surged|dropped|increased|decreased)\b/i;
const uncertain = /\b(?:not|no|denied|would|could|should|may|might|if|plan(?:s|ned)?|possible|expects?|expected|forecast|rumou?r|opinion|scenario|likely|potential)\b/i;

const dictionary: readonly [string, string, EventEntity['kind'], RegExp][] = [
  ['uk-government', 'UK government', 'Organization', /\bUK government\b/i],
  ['world-bank', 'World Bank', 'Organization', /\bWorld Bank\b/i],
  ['SBP', 'State Bank of Pakistan', 'Organization', /\b(?:State Bank of Pakistan|SBP)\b/i],
  ['PSX', 'Pakistan Stock Exchange', 'Organization', /\b(?:Pakistan Stock Exchange|PSX)\b/i],
  ['rate', 'Policy rate', 'Economic', /\b(?:policy|interest) rate\b/i],
  ['banking', 'Banking', 'Sector', /\bbanking\b/i],
  ['energy', 'Energy', 'Sector', /\b(?:energy|fuel)\b/i],
  ['cement', 'Cement', 'Sector', /\bcement\b/i],
  ['technology', 'Technology', 'Sector', /\btechnology\b/i],
];
const issuers: Record<string, RegExp> = {
  PSO: /\b(?:PSO|Pakistan State Oil(?: Company Limited)?)\b/i,
  HBL: /\b(?:HBL|Habib Bank Limited)\b/i,
  LUCK: /\b(?:LUCK|Lucky Cement(?: Limited)?)\b/,
  SYS: /\b(?:SYS|Systems Limited)\b/,
  OGDC: /\b(?:OGDCL?|Oil (?:and|&) Gas Development Company(?: Limited)?)\b/i,
};

function resolveEntities(text: string, field: 'title' | 'summary', base: number, assets: readonly NewsAsset[]) {
  const entities: EventEntity[] = [];
  const mentions: NonNullable<DetectedEvent['mentions']>[number][] = [];
  function add(match: RegExpExecArray, entity: EventEntity) {
    const start = match.index + base;
    mentions.push({ entityId: entity.id, field, start, end: start + match[0].length });
    entities.push(entity);
  }
  const defaults = { status: 'resolved', candidateAssetIds: [], note: null, assetId: null } as const;
  for (const [symbol, alias] of Object.entries(issuers)) {
    const match = alias.exec(text);
    if (!match) continue;
    const candidates = assets.filter(asset => asset.symbol === symbol);
    const asset = candidates.length === 1 ? candidates[0] : undefined;
    add(match, {
      id: 'issuer-' + symbol, name: asset?.name ?? symbol, kind: 'Company',
      assetId: asset?.id ?? null, candidateAssetIds: asset ? [] : candidates.map(item => item.id),
      status: asset ? 'resolved' : candidates.length ? 'ambiguous' : 'unresolved',
      note: asset ? null : 'No unique match in the source catalog.',
    });
  }
  for (const [id, name, kind, pattern] of dictionary) {
    const match = pattern.exec(text);
    if (match) add(match, { ...defaults, id, name, kind });
  }
  if (!entities.some(item => item.kind === 'Company' || item.kind === 'Organization')) {
    const unknown = /\b[A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+){0,2} (?:Limited|Corp|Ltd)\b/.exec(text);
    const ambiguous = /\b(?:Habib Bank|Systems|Lucky)\b/i.exec(text);
    const match = unknown ?? ambiguous;
    if (match) add(match, { ...defaults, id: 'unknown-' + match[0], name: match[0], kind: 'Company',
      status: unknown ? 'unresolved' : 'ambiguous', note: 'No verified asset link.' });
  }
  return { entities, mentions };
}

function assessment(rule: Rule, evidence: EventEvidenceRef[], quantified: string | null, scoped: boolean, cutoff: string, headline=false): EventSignificance {
  // Source variants are repeated coverage, never independent confirmation.
  const points = rule.points + (scoped ? 15 : 0) + (quantified ? 10 : 0);
  const score = rule.labels.length && scoped ? points / 100 : null;
  return {
    score, level: score === null ? null : score >= .7 ? 'High' : score >= .4 ? 'Moderate' : 'Low',
    confidence: score === null ? null : quantified ? .65 : .5,
    version: 'general-1', assessedAt: cutoff,
    note: 'Rule weights use the reported category, scope and presence of a measured change. No independent market confirmation.',
    factors: [
      { name: 'Source quality', assessment: headline ? 'Publisher headline via GNews. Unconfirmed.' : rule.topic === 'Public announcement' ? 'GOV.UK announcement metadata. IIPA generated the summary.' : rule.topic === 'Project approval' ? 'World Bank project record. IIPA generated the summary.' : 'Synthetic article. Source reliability is unverified.', evidence },
      { name: 'Corroboration', assessment: null, evidence: [] },
      { name: 'Event category', assessment: rule.topic + ' (+' + rule.points + ' points)', evidence },
      { name: 'Magnitude', assessment: quantified ? quantified + ' (+10 points)' : null, evidence: quantified ? evidence : [] },
      { name: 'Available evidence', assessment: scoped ? 'Resolved entity (+15 points)' : null, evidence },
    ],
  };
}

// The source only states a Pakistan calendar date. Do not invent a clock time.
function occurrenceDate(text: string, cutoff: string) {
  const date = /^\s*On (\d{4}-\d{2}-\d{2}),/i.exec(text)?.[1];
  if (!date) return null;
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(date)
    && time - 5 * 3600000 <= Date.parse(cutoff) ? date : null;
}

function available(article: NewsArticle, cutoff: number) {
  return [article.discoveredAt, article.ingestedAt, article.publishedAt].every(date => date === null || Date.parse(date) <= cutoff);
}

export function detectEvents(feed: NewsFeed, cutoff: string, scores?: ReadonlyMap<string, HeadlineScore>) {
  const real = feed.synthetic === false;
  if (feed.synthetic !== true && !(real && feed.groups.every(({ canonical, duplicates }) =>
    [canonical,...duplicates].every(article => ['world-bank-pk','gov-uk-pk','pk-references','bis-sbp','gnews'].includes(article.sourceId))))) {
    throw new Error('Unsupported event provenance.');
  }
  const records: { event: DetectedEvent; entities: EventEntity[]; articleId: string }[] = [];
  for (const { canonical: article, duplicates } of feed.groups) {
    if (!available(article, Date.parse(cutoff))) continue;
    // A speech listing alone does not establish a financial decision.
    if (real && article.sourceId === 'bis-sbp') continue;
    if (real && article.sourceId === 'pk-references') {
      const record = referenceEvent(article, feed.assets, cutoff, detectorVersion, scores?.get(article.id));
      if (record) records.push(record);
      continue;
    }
    const seen = new Set<string>();
    for (const field of ['summary', 'title'] as const) {
      for (const sentence of article[field].matchAll(/(?:[^.!?;]|\.(?=\d))+[.!?;]?/g)) {
        const text = sentence[0];
        const headline = real && article.sourceId === 'gnews';
        if (real && field !== (headline ? 'title' : 'summary')) continue;
        if (headline && (/\b(?:propos\w*|consider\w*|seek\w*|will|denies|predict\w*|reject\w*)\b|\?/i.test(article.title) || uncertain.test(article.title))) continue;
        if (article.sourceId === 'world-bank-pk' && !occurrenceDate(text, cutoff)) continue;
        if (!assertion.test(text) || uncertain.test(text) || text.endsWith('?')) continue;
        const { entities, mentions } = resolveEntities(text, field, sentence.index,
          headline ? feed.assets.filter(a=>article.assetIds.includes(a.id)) : feed.assets);
        const scoped = entities.some(entity => entity.status === 'resolved' && entity.kind !== 'Sector');
        for (const rule of rules) {
          if ((article.sourceId === 'world-bank-pk') !== (rule.topic === 'Project approval')) continue;
          if ((article.sourceId === 'gov-uk-pk') !== (rule.topic === 'Public announcement')) continue;
          const match = rule.pattern.exec(text);
          if (!match || seen.has(rule.topic)) continue;
          seen.add(rule.topic);
          const start = sentence.index + match.index;
          const evidence: EventEvidenceRef[] = [
            { kind: 'article', id: article.id, excerpt: match[0], trigger: { field, start, end: start + match[0].length } },
            ...duplicates.filter(alias => available(alias, Date.parse(cutoff))).map(alias => ({ kind: 'article' as const, id: alias.id })),
          ];
          const quantified = text.split(/\band\b/i).find(part => rule.pattern.test(part))?.match(/\b\d+(?:\.\d+)?(?:%(?!\w)| basis points\b)/i)?.[0] ?? null;
          const confidence = scoped ? .85 : .45;
          const identified = scoped && rule.labels.length > 0;
          const labels: EventType[] = rule.topic === 'Project approval' && real
            ? [...rule.labels,'Economic developments'] : rule.labels;
          const significance = assessment(rule, evidence, quantified, scoped, cutoff, headline);
          records.push({
            articleId: article.id, entities,
            event: {
              id: article.id + '-' + rule.topic.toLowerCase().replaceAll(' ', '-'),
              title: rule.topic + ' - ' + article.title, summary: text.trim(),
              occurredAt: headline || article.sourceId === 'gov-uk-pk' ? null : occurrenceDate(text, cutoff), detectedAt: cutoff, confidence,
              status: identified ? 'identified' : 'insufficient',
              statusNote: !identified ? 'Insufficient evidence to resolve the subject or assign a supported event type.'
                : headline ? 'Headline claim only. No independent confirmation or causal attribution.'
                : article.sourceId === 'gov-uk-pk' ? 'Confirms government reporting only. An opinion, proposal or forecast in the headline does not establish a completed action.'
                : null,
              classifications: labels.map(label => ({ label, confidence, method: 'Assertion and trigger rules', version: detectorVersion })),
              assetIds: entities.flatMap(entity => entity.assetId ? [entity.assetId] : []),
              entityIds: entities.map(entity => entity.id), mentions, evidence,
              significance: real ? withSentiment(significance, article, scores?.get(article.id)) : significance,
            },
          });
        }
      }
    }
  }
  return records;
}

export function relateEvents(events: readonly DetectedEvent[], articles: readonly NewsArticle[]): EventRelation[] {
  const byId = new Map(articles.map(article => [article.id, article]));
  const relations: EventRelation[] = [];
  for (const first of events) {
    for (const second of events) {
      if (first.id >= second.id) continue;
      const left = byId.get(first.evidence[0]?.id ?? '');
      const right = byId.get(second.evidence[0]?.id ?? '');
      if (!left || !right) continue;
      if (left.sourceId === 'pk-references' || right.sourceId === 'pk-references') {
        const relation = referenceRelation(first,second,left,right);
        if (relation) relations.push(relation);
        continue;
      }
      // A batch ingestion timestamp cannot establish proximity between approvals.
      const projects = left.sourceId === 'world-bank-pk' && right.sourceId === 'world-bank-pk';
      if (projects && (!first.occurredAt || !second.occurredAt)) continue;
      // Shared institution and nearby approval dates alone over-link unrelated sectors.
      const topics = /\b(?:revenue|flood|irrigation|agriculture|energy|water|education|health|transport|housing|power|tourism)\b/g;
      const sharedTopic = projects ? left.title.toLowerCase().match(topics)?.find(topic =>
        right.title.toLowerCase().match(topics)?.includes(topic)) : undefined;
      if (projects && !sharedTopic && left.title.trim().toLowerCase() !== right.title.trim().toLowerCase()) continue;
      const delta = projects ? Math.abs(Date.parse(first.occurredAt!) - Date.parse(second.occurredAt!))
        : Math.abs(Date.parse(left.publishedAt ?? left.discoveredAt) - Date.parse(right.publishedAt ?? right.discoveredAt));
      if (delta > 30 * 86400000) continue;
      const shared = first.assetIds.find(id => second.assetIds.includes(id));
      const same = left.id === right.id;
      if (!projects && !same && !shared) continue;
      relations.push({
        fromEventId: first.id, toEventId: second.id,
        type: same ? 'Same development' : projects ? 'Temporal development' : 'Shared entity',
        confidence: same ? .9 : delta < 7 * 86400000 ? .75 : .55,
        note: projects ? 'World Bank approvals within 30 days with ' +
          (sharedTopic ? 'a shared topic (' + sharedTopic + ')' : 'matching titles') + '. No causal claim.' : same ? 'Reported together in one canonical article.' : 'Shared asset ' + shared + ' within 30 days. No causal claim.',
        evidence: (same ? [left] : [left, right]).map(article => ({ kind: 'article', id: article.id })),
      });
    }
  }
  return relations;
}
