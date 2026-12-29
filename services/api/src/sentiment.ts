import { execFile } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HeadlineSentiment } from '@ifms/contracts';
import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { requireAuth } from './auth-context.js';
import { HttpError } from './errors.js';
import { newsProvenance, readNewsFeed } from './news.js';

const script = fileURLToPath(new URL('../../analytics/src/ifms_analytics/sentiment.py', import.meta.url));
const prediction = z.strictObject({
  label: z.enum(['negative', 'neutral', 'positive']), score: z.number().min(0).max(1),
}).nullable();

async function infer(titles: string[], model: string) {
  const windows = process.platform === 'win32';
  const args = [...(windows ? ['-3.13'] : []), '-I', '-X', 'utf8', script];
  const output = await new Promise<string>((resolve, reject) => {
    const child = execFile(windows ? 'py' : 'python3', args, {
      windowsHide: true, timeout: 10000, maxBuffer: 65536,
      env: { IIPA_SENTIMENT_MODEL: model, PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot, LOCALAPPDATA: process.env.LOCALAPPDATA },
    }, (error, result) => error ? reject(error) : resolve(result));
    child.stdin?.on('error', reject).end(JSON.stringify(titles));
  });
  return z.array(prediction).length(titles.length).parse(JSON.parse(output));
}

export function createSentimentRouter(pool: Pool) {
  const router = Router();
  let busy = false;
  router.get('/intelligence/sentiment', requireAuth, async (_req, res) => {
    const model = process.env.IIPA_SENTIMENT_MODEL;
    if (!model || !['development', 'test'].includes(process.env.NODE_ENV ?? 'development')
      || newsProvenance() === 'synthetic-v1') {
      res.json({data: null});
      return;
    }
    if (busy) throw new HttpError(503, 'MODEL_BUSY', 'Retry sentiment analysis shortly.');
    busy = true;
    try {
      const feed = await readNewsFeed(pool);
      if (!isAbsolute(model) || feed.synthetic !== false) throw new Error('Sentiment unavailable');
      const articles = feed.groups.slice(0, 50).map(group => group.canonical);
      const titles = z.array(z.string().min(1).max(1024)).parse(articles.map(article => article.title));
      const scores = articles.length ? await infer(titles, model) : [];
      const data: HeadlineSentiment = {
        model: 'fpb-v1',
        predictions: articles.map(({id, title, sourceId}, index) => ({
          id, title, source: feed.sources.find(source => source.id === sourceId)?.name ?? sourceId,
          label: scores[index]?.label ?? null, score: scores[index]?.score ?? null,
        })),
      };
      res.json({data});
    } catch {
      throw new HttpError(503, 'MODEL_UNAVAILABLE', 'Headline sentiment is unavailable.');
    } finally {
      busy = false;
    }
  });
  return router;
}
