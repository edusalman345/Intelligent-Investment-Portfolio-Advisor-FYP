import { gnewsView, refreshGNews } from './gnews-local.js';
import { issuerIndex } from './issuer-discovery.js';
import { financialCategory, issuerLinks, sameStory } from './news-analysis.js';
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

function allowedOrigins(provenance = newsProvenance(), enriched=true) {
  if (enriched && provenance==='pakistan-public') return ['world-bank-pk-v1','gov-uk-pk-v1','bis-sbp-v1','pk-references-v1'];
  return provenance === 'pakistan-public' ? ['world-bank-pk-v1', 'gov-uk-pk-v1'] : [provenance];
}

const runColumns = `id, source_id AS "sourceId", started_at AS "startedAt", finished_at AS "finishedAt",
  status, received, accepted, duplicates, message`;

async function annotate(client:PoolClient, source:SourceId, item:Report) {
  const links=issuerLinks(item.title);
  const stamp=/public timestamp ([^ ]+)\./.exec(item.summary)?.[1];
  const date=item.sourceDate ?? (source==='world-bank-pk' ? /^On (\d{4}-\d{2}-\d{2})/.exec(item.summary)?.[1]
    : stamp ? new Date(Date.parse(stamp)+18000000).toISOString().slice(0,10) : null);
  await client.query(`INSERT INTO news_annotations(article_id,source_date,category,asset_ids,sectors,method)
    VALUES ($1,$2,$3,$4,$5,'Financial title rules v2') ON CONFLICT (article_id) DO NOTHING`,
    [item.id,date,financialCategory(item.title),links.map(x=>x[0]),[...new Set(links.map(x=>x[2]))]]);
}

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
  const real = !source.startsWith('sample-');
  const { category, confidence } = categorize(real ? { title: item.title, summary: '' } : item, source);
  await client.query(`INSERT INTO news_articles
    (id,source_id,external_id,canonical_id,canonical_url,title,summary,category,category_method,
     category_confidence,asset_ids,published_at,discovered_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$13,$9,$10,$11,$12)`,
  [item.id, source, item.externalId, canonical?.id ?? null, item.url, item.title, item.summary,
    category, confidence, item.assetIds, item.publishedAt, item.discoveredAt,
    source === 'bis-sbp' || source === 'pk-references' ? 'Title keyword share v1' : source === 'gov-uk-pk' ? 'News title keyword share v2' : real ? 'Project title keyword share v1' : 'Keyword share v1']);
  return !canonical;
}

async function collectSource(pool: Pool, source: SourceId): Promise<NewsCollectionRun> {
  const provenance = newsProvenance();
  const active = await pool.query('SELECT 1 FROM news_sources WHERE id=$1 AND enabled AND provenance=ANY($2::text[])', [source, allowedOrigins(provenance)]);
  if (!active.rowCount) throw new HttpError(409,'SOURCE_UNAVAILABLE','This source is unavailable.');
  const started = new Date();
  const prior = await pool.query('SELECT a.external_id FROM news_articles a JOIN news_annotations n ON n.article_id=a.id WHERE a.source_id=$1',[source]);
  const batch = await readBatch(source,undefined,undefined,new Set<string>(prior.rows.map(r=>r.external_id)));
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
    if (provenance==='pakistan-public' && batch.items) {
      const pending=await client.query<Report>(`SELECT a.id,a.title,a.summary FROM news_articles a
        LEFT JOIN news_annotations n ON n.article_id=a.id WHERE a.source_id=$1 AND n.article_id IS NULL`,[source]);
      const dates=new Map(batch.items.map(item=>[item.id,item.sourceDate]));
      for (const item of pending.rows) await annotate(client,source,{...item,sourceDate:dates.get(item.id)});
    }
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

async function sources(pool: Pool,enriched=true) {
  const result = await pool.query<NewsSource>(`SELECT id,name,description,health FROM news_sources
    WHERE enabled AND provenance=ANY($1::text[]) ORDER BY name`, [allowedOrigins(newsProvenance(),enriched)]);
  return result.rows;
}

// Only the selected source family participates in a replay.
export async function collectNews(pool: Pool): Promise<void> {
  const enabled = new Set((await sources(pool)).map(source => source.id));
  for (const source of sourceId.options) if (enabled.has(source)) await collectSource(pool,source);
}

type Row = Omit<NewsArticle,'publishedAt'|'discoveredAt'|'ingestedAt'|'processedAt'> & {
  processedAt?: Date | null;
  canonicalId: string | null; publishedAt: Date | null; discoveredAt: Date; ingestedAt: Date;
};

// Analytics callers keep their original inputs. The authenticated M5 routes opt into annotations.
export async function readNewsFeed(pool: Pool, includeMetadata=false): Promise<NewsFeed> {
  const enriched=includeMetadata && newsProvenance()==='pakistan-public';
  const provenance = newsProvenance();
  const reports = await pool.query<Row & {topic?:string;issuers?:string[];method?:string}>(`SELECT a.id,a.source_id AS "sourceId",a.canonical_id AS "canonicalId",
    a.canonical_url AS url,a.title,a.summary,a.category,a.category_method AS "categoryMethod",a.category_confidence AS "categoryConfidence",
    a.asset_ids AS "assetIds",a.published_at AS "publishedAt",a.discovered_at AS "discoveredAt",
    a.ingested_at AS "ingestedAt"
    ${enriched ? `, n.category AS "topic",n.sectors,n.asset_ids AS "issuers",n.method,
      to_char(n.source_date,'YYYY-MM-DD') AS "sourceDate",n.processed_at AS "processedAt"` : ''}
    FROM news_articles a JOIN news_sources s ON a.source_id=s.id
    ${enriched ? 'LEFT JOIN news_annotations n ON n.article_id=a.id' : ''}
    WHERE s.enabled AND s.provenance=ANY($1::text[]) ORDER BY a.discovered_at DESC, a.id`, [allowedOrigins(provenance,enriched)]);

  const duplicates = new Map<string, NewsArticle[]>();
  const canonical: NewsArticle[] = [];
  const categories = new Set<string>();
  for (const { canonicalId, publishedAt, discoveredAt, ingestedAt, topic, issuers, method, processedAt, ...fields } of reports.rows) {
    const article: NewsArticle = { ...fields,
      ...(enriched ? {processedAt:processedAt?.toISOString() ?? null,processingStatus:topic ? 'Processed' : 'Pending'} : {}),
      ...(topic ? {category:topic,assetIds:issuers ?? [],categoryMethod:method,categoryConfidence:undefined} : {}),
      publishedAt: publishedAt?.toISOString() ?? null,
      discoveredAt: discoveredAt.toISOString(), ingestedAt: ingestedAt.toISOString() };
    categories.add(article.category);
    if (canonicalId) duplicates.set(canonicalId, [...duplicates.get(canonicalId) ?? [],article]);
    else canonical.push(article);
  }
  const groups:{canonical:NewsArticle;duplicates:NewsArticle[]}[]=[];
  for (const article of enriched ? canonical.reverse() : canonical) {
    const match=enriched && groups.find(g=>g.canonical.sourceId!==article.sourceId && sameStory(g.canonical,article));
    if (match) match.duplicates.push(article,...(duplicates.get(article.id)??[]));
    else groups.push({canonical:article,duplicates:duplicates.get(article.id)??[]});
  }
  if (enriched) groups.reverse();
  // Editorial references are separate from automatically ingested articles and events.
  const references = provenance === 'pakistan-public' ? {sbpReferences:[
    { symbol:'SBP', date:'2026-12-14', title:'Monetary Policy Statement',
      url:'https://www.sbp.org.pk/assets/documents/press-release/PR-14-December-2026.pdf' },
    { symbol:'SBP', date:'2026-10-26', title:'Monetary Policy Statement',
      url:'https://www.sbp.org.pk/assets/documents/press-release/PR-26-Oct-2026-Eng.pdf' },
    ...await readSbpSpeeches(),
  ].filter(ref=>!enriched || !canonical.some(a=>a.url===ref.url))} : {};
  return { ...references, groups, sources: await sources(pool,enriched), categories: [...categories].sort(), assets: enriched || provenance === 'synthetic-v1' ? assets : [], synthetic: provenance === 'synthetic-v1' };
}

export function createNewsRouter(pool: Pool, refreshEvents?: (pool: Pool) => Promise<unknown>) {
  const router = Router();
  router.get('/news', requireAuth, async (_req,res) => {
    res.json({ data: await readNewsFeed(pool,true) });
  });
  router.get('/news/operations', requireAdmin, async (_req,res) => {
    const result = await pool.query<NewsCollectionRun>(`SELECT ${runColumns}
      FROM news_collection_runs WHERE source_id IN (SELECT id FROM news_sources WHERE provenance=ANY($1::text[]))
      ORDER BY started_at DESC, id LIMIT 100`, [allowedOrigins()]);
    const discovery=process.env.NODE_ENV==='development' && newsProvenance()==='pakistan-public'
      ? issuerIndex.read() : undefined;
    res.set('Cache-Control','private, no-store');
    res.json({ data: { sources: await sources(pool), runs: result.rows, discovery } });
  });
  router.get('/news/gnews',requireAuth,(_req,res)=>{res.json({data:gnewsView()});});
  router.post('/news/gnews',requireAdmin,requireCsrf,(_req,res)=>{
    if(!gnewsView())throw new HttpError(503,'SOURCE_UNAVAILABLE','GNews disabled.');
    void refreshGNews(true);
    res.status(202).json({data:gnewsView()});
  });
  router.get('/news/:id', requireAuth, async (req,res) => {
    const id = parse(z.string().regex(/^[a-z0-9-]{1,100}$/), req.params.id);
    const feed = await readNewsFeed(pool,true);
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
