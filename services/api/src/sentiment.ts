import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NewsFeed, HeadlineSentiment } from '@ifms/contracts';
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


const version = 'fpb-v1';
const digest = (title:string)=>createHash('sha256').update(title,'utf8').digest('hex');
function configured() {
  const model=process.env.IIPA_SENTIMENT_MODEL;
  if (!model || !['development','test'].includes(process.env.NODE_ENV ?? 'development') ||
      newsProvenance()==='synthetic-v1') return;
  if (!isAbsolute(model)) throw Error('Invalid classifier configuration');
  return model;
}

type Saved = { article_id:string; title_digest:string; label:'negative'|'neutral'|'positive'|null;
  score:number|null; classified_at:Date };

async function installed(pool:Pool) {
  return (await pool.query("SELECT to_regclass('public.headline_scores') IS NOT NULL AS ready")).rows[0].ready;
}

async function snapshot(pool:Pool,transientModel?:string,input?:NewsFeed) {
  const feed=input??await readNewsFeed(pool,true);
  if (feed.synthetic!==false) throw Error('Public sources required');
  const articles=feed.groups.map(({canonical})=>canonical);
  // Retain bounded on-demand inference for a localhost still running migration 017.
  const temporary:Saved[]=[];
  if (transientModel) {
    for(let i=0;i<articles.length;i+=50){
      const batch=articles.slice(i,i+50);
      const scores=await infer(batch.map(a=>a.title),transientModel);
      batch.forEach((a,n)=>temporary.push({article_id:a.id,title_digest:digest(a.title),
        label:scores[n]?.label??null,score:scores[n]?.score??null,classified_at:new Date()}));
    }
  }
  const saved=transientModel ? {rows:temporary} : await pool.query<Saved>(`SELECT article_id,title_digest,label,score,classified_at
    FROM headline_scores WHERE model_version=$1 AND article_id=ANY($2::text[])`,[version,articles.map(a=>a.id)]);
  const records=new Map(saved.rows.map(row=>[row.article_id+row.title_digest,row]));
  const sources=new Map(feed.sources.map(s=>[s.id,s.name]));
  return articles.map(article=>({article,source:sources.get(article.sourceId)??article.sourceId,
    saved:records.get(article.id+digest(article.title))}));
}

export async function eventScores(pool:Pool,feed:NewsFeed) {
  if (feed.synthetic!==false || !(await installed(pool))) return;
  const scores=new Map<string,{model:string;classifiedAt:string;score:number|null;label:string|null}>();
  for (const {article,saved} of await snapshot(pool,undefined,feed)) {
    if (saved) scores.set(article.id,{model:version,classifiedAt:saved.classified_at.toISOString(),
      label:saved.label,score:saved.score});
  }
  return scores;
}

export async function scoreHeadlines(pool:Pool, classify=infer) {
  const model=configured();
  if (!model || !(await installed(pool))) return;
  const pending=(await snapshot(pool)).filter(row=>!row.saved).map(row=>row.article);
  for (let offset=0;offset<pending.length;offset+=50) {
    const batch=pending.slice(offset,offset+50);
    const titles=z.array(z.string().min(1).max(1024)).parse(batch.map(a=>a.title));
    const results=await classify(titles,model);
    const rows=batch.map((a,i)=>({article_id:a.id,title_digest:digest(a.title),
      label:results[i]?.label??null,score:results[i]?.score??null}));
    await pool.query(`INSERT INTO headline_scores(article_id,model_version,title_digest,label,score)
      SELECT article_id,$1,title_digest,label,score FROM jsonb_to_recordset($2::jsonb)
        AS r(article_id text,title_digest text,label text,score double precision)
      ON CONFLICT DO NOTHING`,[version,JSON.stringify(rows)]);
  }
}

// A classifier outage must not roll back collection or prevent other modules running.
export async function refreshHeadlines(pool:Pool) {
  try { await scoreHeadlines(pool); }
  catch { process.stderr.write('Headline classification pending. Retry during the next collection.\n'); }
}

export function createSentimentRouter(pool:Pool) {
  const router=Router();
  let transient:ReturnType<typeof snapshot>|undefined;
  router.get('/intelligence/sentiment',requireAuth,async (_req,res)=>{
    res.set('Cache-Control','private, no-store');
    try {
      const model=configured();
      if (!model) { res.json({data:null}); return; }
      const persisted=await installed(pool);
      const rows=persisted ? await snapshot(pool) : await (transient??=snapshot(pool,model).finally(()=>{transient=undefined;}));
      const data:HeadlineSentiment={
        model:version,persisted,
        pending:rows.filter(r=>!r.saved).length,
        predictions:rows.flatMap(({article,source,saved})=>saved ? [{
          id:article.id,title:article.title,source,symbols:article.assetIds,publishedAt:article.publishedAt,
          classifiedAt:saved.classified_at.toISOString(),label:saved.label,score:saved.score,
        }] : []),
      };
      res.json({data});
    } catch {
      throw new HttpError(503,'MODEL_UNAVAILABLE','Headline sentiment is unavailable.');
    }
  });
  return router;
}

// Keep third-party headline inference separate from persistent approved sources.
export async function transientScores(items:readonly {id:string;title:string}[]) {
  const results=new Map<string,import('./events-public.js').HeadlineScore>();
  const model=configured();
  if (!model) return results;
  for(let offset=0;offset<items.length;offset+=50) {
    const batch=items.slice(offset,offset+50);
    const predictions=await infer(batch.map(a=>a.title),model);
    predictions.forEach((p,i)=>{
      if(p)results.set(batch[i]!.id,{...p,model:version,classifiedAt:new Date().toISOString()});
    });
  }
  return results;
}
