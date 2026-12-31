import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import type { VolumeReview } from '@ifms/contracts';
import { requireAdmin,requireCsrf } from './auth-context.js';
import { HttpError,parse } from './errors.js';
import type { AppConfig } from './config.js';
import type { localReader } from './psx-archive.js';
import { fitVolume,type VolumeRow } from './volume-fit.js';
import { newsProvenance } from './news.js';

const version='volume-tail-v1';
const dataset='reviewed-equities-2026';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const equities=['OGDC','PSO','HBL','LUCK','SYS'];
type Run={id:string;version:string;dataset:string;digest:string;createdAt:Date};

async function reviewed(pool:Pool){
  const client=await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
    await client.query('SET LOCAL ROLE psx_reader');
    const result=await client.query<VolumeRow & {asset:string}>(`SELECT asset_id AS asset,symbol,
      to_char(trading_date,'YYYY-MM-DD') AS day,volume::text
      FROM psx_private.extended_archive
      WHERE trading_date >= DATE '2026-01-01' AND trading_date < DATE '2027-01-01'
      AND synthetic='false'::jsonb AND
      ((series_code='STOCKWISE' AND symbol=ANY($1::text[])) OR (series_code='KSE100' AND symbol='KSE100'))
      ORDER BY trading_date,symbol LIMIT 2200`,[equities]);
    await client.query('COMMIT');
    for(const symbol of [...equities,'KSE100']){
      if(new Set(result.rows.filter(r=>r.symbol===symbol).map(r=>r.asset)).size!==1) throw Error('Coverage unavailable');
    }
    return {rows:result.rows,reference:hash(JSON.stringify(result.rows))};
  } finally {client.release(true);}
}

export function volumeRouter(pool:Pool,config:AppConfig,reader:ReturnType<typeof localReader>){
  const router=Router();
  const root='/intelligence/volume-models';
  const dir=process.env.IIPA_VOLUME_MODELS;
  let fitting=false;
  router.use(root,requireAdmin,(req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if (!dir || !isAbsolute(dir) || config.nodeEnv!=='development' || config.host!=='127.0.0.1' ||
        config.trustProxyLoopback || newsProvenance()!=='pakistan-public' || !reader || req.auth!.user.id!==reader.account) {
      if (req.method==='GET') {res.json({data:null});return;}
      throw new HttpError(403,'MODEL_DISABLED','Local training is unavailable.');
    }
    next();
  });
  async function review(user:string):Promise<VolumeReview> {
    const {reference}=await reviewed(reader!.pool);
    const active=await pool.query('SELECT run_id FROM local_model_reviews WHERE reviewer=$1 ORDER BY reviewed_at DESC,id DESC LIMIT 1',[user]);
    const saved=await pool.query<Run>(`SELECT id,version,dataset,digest,created_at AS "createdAt" FROM local_model_runs
      WHERE operator_id=$1 ORDER BY (id=$2) DESC,created_at DESC LIMIT 30`,[user,active.rows[0]?.run_id??null]);
    const runs:VolumeReview['runs']=[];
    for(const row of saved.rows){
      const text=await readFile(join(dir!,row.id+'.json'),'utf8');
      if (hash(text)!==row.digest) throw Error('Artifact unavailable');
      const file=JSON.parse(text) as {reference:string; models:ReturnType<typeof fitVolume>[]};
      if(file.reference!==reference) continue;
      runs.push({id:row.id,createdAt:row.createdAt.toISOString(),version:row.version,dataset:row.dataset,
        fits:file.models.map(model=>model.fit)});
    }
    return {activeId:runs.find(r=>r.id===active.rows[0]?.run_id)?.id??null,runs};
  }
  const unavailable=()=>new HttpError(503,'MODEL_UNAVAILABLE','Check the authorized dataset and restricted model store.');
  router.get(root,async(req,res)=>{
    try{res.json({data:await review(req.auth!.user.id)});}catch{throw unavailable();}
  });
  router.post(root,requireCsrf,async(req,res)=>{
    parse(z.strictObject({}),req.body);
    if(fitting) throw new HttpError(409,'TRAINING_BUSY','A fit is already running.');
    fitting=true;
    try {
      const {rows,reference}=await reviewed(reader!.pool);
      const models=equities.map(symbol=>fitVolume(rows,symbol));
      const text=JSON.stringify({version,dataset,reference,models});
      const id=randomUUID();
      await writeFile(join(dir!,id+'.json'),text,{flag:'wx',mode:0o600});
      await pool.query('INSERT INTO local_model_runs(id,operator_id,version,dataset,digest) VALUES($1,$2,$3,$4,$5)',
        [id,req.auth!.user.id,version,dataset,hash(text)]);
      res.status(201).json({data:{id}});
    }catch{throw unavailable();}finally{fitting=false;}
  });
  router.post(root+'/activate',requireCsrf,async(req,res)=>{
    const {id}=parse(z.strictObject({id:z.uuid().nullable()}),req.body);
    const user=req.auth!.user.id;
    const state=await review(user).catch(()=>{throw unavailable();});
    if(id && !state.runs.some(r=>r.id===id)) throw new HttpError(409,'NOT_ELIGIBLE','Select an available run.');
    await pool.query('INSERT INTO local_model_reviews(run_id,reviewer) VALUES($1,$2)',[id,user]);
    res.json({data:{activeId:id}});
  });
  return router;
}
