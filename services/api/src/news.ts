import { readSbpSpeeches } from './news-free-sbp.js';
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import type { NewsArticle, NewsCollectionRun, NewsFeed, NewsSource } from '@ifms/contracts';
import { requireAdmin, requireAuth, requireCsrf } from './auth-context.js';
import { HttpError, parse } from './errors.js';
import { assets, categorize, nearDuplicate, readBatch, sourceId, type Report, type SourceId } from './news-feed.js';

export function newsProvenance() {
  const mode = process.env.IIPA_NEWS_MODE;
  if (['development', 'test'].includes(process.env.NODE_ENV || 'development')) {
    if (mode === 'world-bank-pk') return 'world-bank-pk-v1';
    if (mode === 'pakistan-public') return 'pakistan-public';
  }
  if (!mode || mode === 'synthetic') return 'synthetic-v1';
  throw new HttpError(503, 'SOURCE_UNAVAILABLE', 'This source is unavailable.');
}

function allowedOrigins(provenance = newsProvenance()) {
  return provenance === 'pakistan-public' ? ['world-bank-pk-v1', 'gov-uk-pk-v1'] : [provenance];
}

const runColumns = `id, source_id AS "sourceId", started_at AS "startedAt", finished_at AS "finishedAt",
  status, received, accepted, duplicates, message`;

async function saveReport(client: PoolClient, source: SourceId, item: Report) {
  const existing = await client.query('SELECT 1 FROM news_articles WHERE source_id=$1 AND external_id=$2',
    [source, item.externalId]);
  if (existing.rowCount) return false;

  const matches = await client.query<Report>(`SELECT a.id, a.title, a.asset_ids AS "assetIds",
    a.discovered_at AS "discoveredAt", a.canonical_url AS url
    FROM news_articles a WHERE canonical_id IS NULL AND (canonical_url=$1 OR
      (discovered_at BETWEEN $2::timestamptz - interval '48 hours' AND $2::timestamptz + interval '48 hours'
        AND asset_ids && $3::text[]))
    ORDER BY (canonical_url=$1) DESC, ingested_at, id LIMIT 100`, [item.url,item.discoveredAt,item.assetIds]);
  const canonical = matches.rows.find(row => row.url === item.url || nearDuplicate(item,row));
  // The institution name in the template is not evidence of a banking topic.
  const real = source === 'world-bank-pk' || source === 'gov-uk-pk';
  const { category, confidence } = categorize(real ? { title: item.title, summary: '' } : item, source);
  await client.query(`INSERT INTO news_articles
    (id,source_id,external_id,canonical_id,canonical_url,title,summary,category,category_method,
     category_confidence,asset_ids,published_at,discovered_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$13,$9,$10,$11,$12)`,
  [item.id, source, item.externalId, canonical?.id ?? null, item.url, item.title, item.summary,
    category, confidence, item.assetIds, item.publishedAt, item.discoveredAt,
    source === 'gov-uk-pk' ? 'News title keyword share v2' : real ? 'Project title keyword share v1' : 'Keyword share v1']);
  return !canonical;
}

async function collectSource(pool: Pool, source: SourceId): Promise<NewsCollectionRun> {
  const provenance = newsProvenance();
  const active = await pool.query('SELECT 1 FROM news_sources WHERE id=$1 AND enabled AND provenance=ANY($2::text[])', [source, allowedOrigins(provenance)]);
  if (!active.rowCount) throw new HttpError(409,'SOURCE_UNAVAILABLE','This source is unavailable.');
  const started = new Date();
  const batch = await readBatch(source);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Short critical section across sources to serialize canonical matching with inserts.
    await client.query('SELECT pg_advisory_xact_lock(7402306)');
    const allowed = await client.query(`SELECT 1 FROM news_sources
      WHERE id=$1 AND enabled AND provenance=ANY($2::text[]) FOR UPDATE`, [source, allowedOrigins(provenance)]);
    if (!allowed.rowCount) throw new HttpError(409,'SOURCE_UNAVAILABLE','This source is unavailable.');

    const received = batch.items?.length ?? 0;
    let accepted = 0;
    for (const item of batch.items ?? []) if (await saveReport(client,source,item)) accepted++;
    await client.query(`UPDATE news_sources SET health=$2,
      last_success_at=CASE WHEN $2='ready' THEN clock_timestamp() ELSE last_success_at END WHERE id=$1`,
    [source, batch.error ? 'unavailable' : 'ready']);
    const run = await client.query<NewsCollectionRun>(`INSERT INTO news_collection_runs
      (id,source_id,started_at,status,received,accepted,duplicates,message)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${runColumns}`,
    [randomUUID(), source, started, batch.error ? 'failed' : 'completed',
      received, accepted, received-accepted, batch.error ?? null]);
    await client.query('COMMIT');
    return run.rows[0]!;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

async function sources(pool: Pool) {
  const result = await pool.query<NewsSource>(`SELECT id,name,description,health FROM news_sources
    WHERE enabled AND provenance=ANY($1::text[]) ORDER BY name`, [allowedOrigins()]);
  return result.rows;
}

// Only the selected source family participates in a replay.
export async function collectNews(pool: Pool): Promise<void> {
  const enabled = new Set((await sources(pool)).map(source => source.id));
  for (const source of sourceId.options) if (enabled.has(source)) await collectSource(pool,source);
}

type Row = Omit<NewsArticle,'publishedAt'|'discoveredAt'|'ingestedAt'> & {
  canonicalId: string | null; publishedAt: Date | null; discoveredAt: Date; ingestedAt: Date;
};

export async function readNewsFeed(pool: Pool): Promise<NewsFeed> {
  const provenance = newsProvenance();
  const reports = await pool.query<Row>(`SELECT a.id,a.source_id AS "sourceId",a.canonical_id AS "canonicalId",
    a.canonical_url AS url,a.title,a.summary,a.category,a.category_method AS "categoryMethod",a.category_confidence AS "categoryConfidence",
    a.asset_ids AS "assetIds",a.published_at AS "publishedAt",a.discovered_at AS "discoveredAt",
    a.ingested_at AS "ingestedAt" FROM news_articles a JOIN news_sources s ON a.source_id=s.id
    WHERE s.enabled AND s.provenance=ANY($1::text[]) ORDER BY a.discovered_at DESC, a.id`, [allowedOrigins(provenance)]);

  const duplicates = new Map<string, NewsArticle[]>();
  const canonical: NewsArticle[] = [];
  const categories = new Set<string>();
  for (const { canonicalId, publishedAt, discoveredAt, ingestedAt, ...fields } of reports.rows) {
    const article: NewsArticle = { ...fields, publishedAt: publishedAt?.toISOString() ?? null,
      discoveredAt: discoveredAt.toISOString(), ingestedAt: ingestedAt.toISOString() };
    categories.add(article.category);
    if (canonicalId) duplicates.set(canonicalId, [...duplicates.get(canonicalId) ?? [],article]);
    else canonical.push(article);
  }
  const groups = canonical.map(article => ({ canonical: article, duplicates: duplicates.get(article.id) ?? [] }));
  // Editorial references are separate from automatically ingested articles and events.
  const references = provenance === 'pakistan-public' ? {sbpReferences:[
    { symbol:'SBP', date:'2026-12-14', title:'Monetary Policy Statement',
      url:'https://www.sbp.org.pk/assets/documents/press-release/PR-14-December-2026.pdf' },
    { symbol:'SBP', date:'2026-10-26', title:'Monetary Policy Statement',
      url:'https://www.sbp.org.pk/assets/documents/press-release/PR-26-Oct-2026-Eng.pdf' },
    ...await readSbpSpeeches(),
  ]} : {};
  return { ...references, groups, sources: await sources(pool), categories: [...categories].sort(), assets: provenance === 'synthetic-v1' ? assets : [], synthetic: provenance === 'synthetic-v1' };
}

export function createNewsRouter(pool: Pool, refreshEvents?: (pool: Pool) => Promise<unknown>) {
  const router = Router();
  router.get('/news', requireAuth, async (_req,res) => {
    res.json({ data: await readNewsFeed(pool) });
  });
  router.get('/news/operations', requireAdmin, async (_req,res) => {
    const result = await pool.query<NewsCollectionRun>(`SELECT ${runColumns}
      FROM news_collection_runs WHERE source_id IN (SELECT id FROM news_sources WHERE provenance=ANY($1::text[]))
      ORDER BY started_at DESC, id LIMIT 100`, [allowedOrigins()]);
    res.json({ data: { sources: await sources(pool), runs: result.rows } });
  });
  router.get('/news/:id', requireAuth, async (req,res) => {
    const id = parse(z.string().regex(/^[a-z0-9-]{1,100}$/), req.params.id);
    const feed = await readNewsFeed(pool);
    const group = feed.groups.find(g => g.canonical.id === id || g.duplicates.some(a => a.id === id));
    res.json({ data: group ?? null });
  });
  router.post('/news/collections', requireAdmin, requireCsrf, async (req,res) => {
    const body = parse(z.strictObject({ sourceId }),req.body);
    const run = await collectSource(pool,body.sourceId);
    // Collection has already committed. Replays must retry downstream work too.
    if (run.status === 'completed' && refreshEvents) {
      try { await refreshEvents(pool); }
      catch {
        const message = 'Collection completed. Event processing is pending. Retry collection to refresh events.';
        await pool.query('UPDATE news_collection_runs SET message=$1 WHERE id=$2', [message,run.id]);
        res.json({ data: { ...run, message } });
        return;
      }
    }
    res.json({ data: run });
  });
  return router;
}
