import { observedActivity } from './news-activity.js';
import { gnewsView } from './gnews-local.js';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import type { IntelligenceSignals, ModelEvaluation, ModelRun, SignalKind } from '@ifms/contracts';
import { requireAdmin, requireAuth, requireCsrf } from './auth-context.js';
import { HttpError, parse } from './errors.js';
import { newsProvenance, readNewsFeed } from './news.js';
import { withTimes } from './publication-times.js';
import { newsActivity, reviewedCoverage } from './news-activity.js';
import { readTrainingBars } from './training-bars.js';

const features = ['sentiment', 'anomaly', 'trend'] as const;
const script = fileURLToPath(new URL('../../analytics/src/ifms_analytics/intelligence.py', import.meta.url));
type Report = Pick<ModelEvaluation, 'note'|'metrics'|'support'|'period'|'splitId'> & { passed: boolean };
interface Output {
  version: string;
  digest: string;
  dataset: string;
  reports: Record<SignalKind, Report>;
  signals: IntelligenceSignals['signals'];
  artifact: { config: Record<string, number> };
}

async function compute(snapshot: string): Promise<Output> {
  if (Buffer.byteLength(snapshot) > 512 * 1024) throw new Error('Batch too large');
  const windows = process.platform === 'win32';
  const args = [...(windows ? ['-3.13'] : []), '-I', '-X', 'utf8', script];
  // No shell, URLs, application secrets, or user-controlled command arguments.
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = execFile(windows ? 'py' : 'python3', args, {
      timeout: 15000, maxBuffer: 1024 * 1024, windowsHide: true,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, LOCALAPPDATA: process.env.LOCALAPPDATA },
    }, (error, result) => error ? reject(error) : resolve(result));
    child.stdin?.on('error', reject).end(snapshot);
  });
  const output: Output = JSON.parse(stdout);
  if (!/^[a-f0-9]{64}$/.test(output.digest) || !Array.isArray(output.signals)
    || !features.every(k => output.reports[k].support > 0 && output.reports[k].metrics.length > 0)) {
    throw new Error('Invalid analysis');
  }
  return output;
}

interface Batch {
  id: string;
  result: Output | null;
  started_at: Date;
  finished_at: Date | null;
  state: ModelRun['status'];
  eligible: boolean;
}

async function models(pool: Pool) {
  const batches = await pool.query<Batch>(`SELECT id, started_at, finished_at, state, eligible,
    result - 'signals' AS result FROM intelligence_batches ORDER BY started_at DESC LIMIT 30`);
  const active = await pool.query('SELECT batch_id FROM intelligence_reviews ORDER BY revision DESC LIMIT 1');
  const runs: ModelRun[] = [];
  const evaluations: ModelEvaluation[] = [];
  for (const batch of batches.rows) {
    const output = batch.result;
    for (const feature of features) {
      const id = batch.id + '-' + feature;
      const modelVersion = output?.version ?? 'Pending';
      runs.push({
        id, batchId: batch.id, eligible: batch.eligible, feature, modelVersion,
        dataset: 'Synthetic corpus and replay', datasetVersion: output?.dataset ?? 'Unavailable',
        startedAt: batch.started_at.toISOString(), finishedAt: batch.finished_at?.toISOString() ?? null,
        status: batch.state, artifactDigest: output?.digest ?? null,
        parameters: Object.entries(output?.artifact.config ?? {}).map(([name,value]) => ({ name, value: String(value) })),
        note: batch.state === 'failed' ? 'Training failed. Check synthetic inputs and the Python runtime, then retry.'
          : 'Synthetic batch only. The text classifier, robust anomaly baseline and activity comparison are reviewed together.',
      });
      if (output) evaluations.push({ ...output.reports[feature], id, runId: id, modelVersion, feature });
    }
  }
  return { syntheticEnabled: true, runs, evaluations, activeId: active.rows[0]?.batch_id ?? null };
}

function requireSyntheticMode() {
  if (newsProvenance() !== 'synthetic-v1') {
    throw new HttpError(409, 'TRAINING_DISABLED', 'Synthetic batches are disabled for this feed.');
  }
}

async function train(pool: Pool, userId: string) {
  await pool.query(`UPDATE intelligence_batches SET state='failed', finished_at=clock_timestamp()
    WHERE state='running' AND started_at < now()-interval '2 minutes'`);
  const job = await pool.query<{id:string}>(`INSERT INTO intelligence_batches (trained_by,state)
    VALUES ($1,'running') ON CONFLICT DO NOTHING RETURNING id`, [userId]);
  const id = job.rows[0]?.id;
  if (!id) throw new HttpError(409, 'TRAINING_BUSY', 'A training job is already running.');
  try {
    const feed = await readNewsFeed(pool);
    const bars = await readTrainingBars();
    if (feed.synthetic !== true || !feed.groups.length || !bars.length) throw new Error('Missing synthetic inputs');
    const articles = feed.groups.map(({canonical}) => canonical);
    const snapshot = JSON.stringify({ synthetic: true, articles, bars });
    const output = await compute(snapshot);
    const eligible = features.every(kind => output.reports[kind].passed === true);
    const result = await pool.query(`UPDATE intelligence_batches SET state='completed', finished_at=clock_timestamp(),
      input_snapshot=$2, result=$3, eligible=$4 WHERE id=$1 AND state='running'`,
      [id, snapshot, JSON.stringify(output), eligible]);
    if (!result.rowCount) throw new Error('Interrupted job');
    return id;
  } catch {
    await pool.query(`UPDATE intelligence_batches SET state='failed', finished_at=clock_timestamp()
      WHERE id=$1 AND state='running'`, [id]);
    throw new HttpError(503, 'TRAINING_FAILED', 'Training unavailable. Check synthetic input coverage and Python availability.');
  }
}

export function createIntelligenceRouter(pool: Pool) {
  const router = Router();
  router.get('/intelligence/news-activity',requireAuth,async (_req,res)=>{
    res.set('Cache-Control','private, no-store');
    const feed=withTimes(await readNewsFeed(pool,true));
    const data=newsActivity(feed,reviewedCoverage(process.env.IIPA_NEWS_COVERAGE));
    if(data){
      const search=gnewsView();
      // Partial pages stay available in News but cannot skew the activity window.
      data.sample=observedActivity(feed,search?.finished?search.rows:[]);
      if(search && !search.finished)data.sample.searchStatus=search.status;
    }
    res.json({data});
  });
  router.get('/intelligence/signals', requireAuth, async (_req,res) => {
    if (newsProvenance() !== 'synthetic-v1') {
      res.json({data:{signals:[], assets:[], articles:[], synthetic:false, evaluatedAt:null}});
      return;
    }
    const active = await pool.query<{signals: IntelligenceSignals['signals']; finished_at: Date}>(`
      SELECT result->'signals' AS signals, finished_at FROM intelligence_batches
      WHERE id=(SELECT batch_id FROM intelligence_reviews ORDER BY revision DESC LIMIT 1) AND eligible`);
    const feed = await readNewsFeed(pool);
    const articles = feed.synthetic ? feed.groups.map(({canonical: a}) => ({
      id:a.id, canonicalId:a.id, title:a.title, href:'/news/'+encodeURIComponent(a.id),
      source:feed.sources.find(source => source.id===a.sourceId)?.name ?? 'Unavailable', publishedAt:a.publishedAt,
    })) : [];
    const allowed = new Set(articles.map(article => article.id));
    const signals = (active.rows[0]?.signals ?? []).filter(signal => signal.articleIds.every(id => allowed.has(id)));
    const assets = [...feed.assets, {id:'Market',symbol:'Market',name:'Market-wide'}];
    res.json({data:{signals, assets, articles, synthetic:true, evaluatedAt:active.rows[0]?.finished_at ?? null}});
  });
  router.get('/intelligence/models', requireAdmin, async (_req,res) => {
    if (newsProvenance() !== 'synthetic-v1') {
      res.json({data:{syntheticEnabled:false, runs:[], evaluations:[], activeId:null}});
      return;
    }
    res.json({data:await models(pool)});
  });
  router.post('/intelligence/train', requireAdmin, requireCsrf, async (req,res) => {
    requireSyntheticMode();
    parse(z.strictObject({}), req.body);
    res.status(201).json({data:{runId:await train(pool,req.auth!.user.id)}});
  });
  router.post('/intelligence/activate', requireAdmin, requireCsrf, async (req,res) => {
    requireSyntheticMode();
    const {runId} = parse(z.strictObject({runId:z.uuid()}), req.body);
    const decision = await pool.query(`INSERT INTO intelligence_reviews(batch_id,reviewer)
      SELECT id,$2 FROM intelligence_batches WHERE id=$1 AND eligible AND state='completed'`,
      [runId,req.auth!.user.id]);
    if (!decision.rowCount) throw new HttpError(409,'NOT_ELIGIBLE','Select a completed run that passed evaluation.');
    res.json({data:{activeId:runId}});
  });
  return router;
}
