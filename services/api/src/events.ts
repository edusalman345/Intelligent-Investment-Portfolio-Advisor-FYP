import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import type { DetectedEvent, EventDataset, EventEntity, EventRelation } from '@ifms/contracts';
import { requireAuth } from './auth-context.js';
import { HttpError, parse } from './errors.js';
import { detectEvents, detectorVersion, relateEvents } from './events-detect.js';
import { eventScores } from './sentiment.js';
import { readNewsFeed } from './news.js';

// Only the server-side collection job writes results. Investor reads are side-effect free.
export async function refreshEvents(pool: Pool): Promise<void> {
  const feed = await readNewsFeed(pool,true);
  const scores=await eventScores(pool,feed);
  const cutoff = new Date().toISOString();
  const records = detectEvents(feed, cutoff, scores);
  const relations = relateEvents(records.map(item => item.event), feed.groups.map(group => group.canonical));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(6008)');
    for (const { event, entities, articleId } of records) {
      await client.query(
        'INSERT INTO detected_events(id, article_id, version, detected_at, record, entities) ' +
        'VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET ' +
        'version=excluded.version, detected_at=excluded.detected_at, record=excluded.record, entities=excluded.entities ' +
        "WHERE detected_events.record->'significance'->'factors' IS DISTINCT FROM excluded.record->'significance'->'factors' OR " +
        'detected_events.version <> excluded.version OR detected_events.record->\'evidence\' <> excluded.record->\'evidence\'',
        [event.id, articleId, detectorVersion, cutoff, event, JSON.stringify(entities)],
      );
    }
    for (const link of relations) {
      await client.query(
        'INSERT INTO event_relations(first_id,second_id,relation) VALUES ($1,$2,$3) ' +
        'ON CONFLICT (first_id,second_id) DO UPDATE SET relation=excluded.relation WHERE event_relations.relation <> excluded.relation',
        [link.fromEventId, link.toEventId, link],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function readEvents(pool: Pool): Promise<EventDataset> {
  const feed = await readNewsFeed(pool,true);
  const sources = new Map(feed.sources.map(source => [source.id, source.name]));
  const articles = feed.groups.flatMap(({ canonical, duplicates }) =>
    [canonical, ...duplicates].map(item => ({
      id: item.id, canonicalId: canonical.id, publishedAt: item.publishedAt,
      title: item.title, source: sources.get(item.sourceId) ?? 'Unavailable', href: '/news/' + encodeURIComponent(canonical.id),
    })));
  const result = await pool.query<{ record: DetectedEvent; entities: EventEntity[]; links: EventRelation[] }>(
    'SELECT e.record, e.entities, ARRAY(SELECT relation FROM event_relations WHERE first_id=e.id) AS links ' +
    'FROM detected_events e WHERE e.article_id=ANY($1::text[]) AND e.version=$2 ORDER BY e.detected_at DESC, e.id',
    [feed.groups.map(item => item.canonical.id), detectorVersion],
  );
  const events = result.rows.map(row => row.record);
  const visible = new Set(events.map(event => event.id));
  // Never surface stale edges stored by earlier versions of the detector.
  const allowed=new Map(relateEvents(events,feed.groups.map(g=>g.canonical))
    .map(link=>[link.fromEventId+':'+link.toEventId,link]));
  return {
    synthetic: feed.synthetic, events, articles, assets: feed.assets, signals: [], observations: [],
    entities: [...new Map(result.rows.flatMap(row => row.entities.map(entity => [entity.id, entity] as const))).values()],
    relations: result.rows.flatMap(row => row.links.flatMap(link => {
      const current=allowed.get(link.fromEventId+':'+link.toEventId);
      return current && visible.has(link.toEventId) ? [current] : [];
    })),
  };
}

export function createEventsRouter(pool: Pool) {
  const router = Router();
  router.get('/events', requireAuth, async (_request, response) => {
    response.set('Cache-Control','private, no-store');
    response.json({ data: await readEvents(pool) });
  });
  router.get('/events/:id', requireAuth, async (request, response) => {
    const id = parse(z.string().regex(/^[a-z0-9-]{1,130}$/), request.params.id);
    response.set('Cache-Control','private, no-store');
    const data = await readEvents(pool);
    const event = data.events.find(item => item.id === id);
    if (!event) throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event unavailable.');
    response.json({ data: {
      synthetic: data.synthetic, event,
      articles: data.articles.filter(article => event.evidence.some(ref => ref.id === article.id)),
      assets: data.assets.filter(asset => event.assetIds.includes(asset.id)),
      entities: data.entities.filter(entity => event.entityIds.includes(entity.id)),
      relations: data.relations.filter(link => link.fromEventId === id || link.toEventId === id),
    } });
  });
  return router;
}
