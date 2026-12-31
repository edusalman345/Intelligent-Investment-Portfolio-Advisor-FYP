import { watchSymbols, type PkrWatchlist } from '@ifms/contracts';
import { Router } from 'express';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { requireAuth, requireCsrf } from './auth-context.js';
import { HttpError, parse } from './errors.js';
import { atomic, audit, name, uniqueConflict, uuid } from './portfolio.js';

const symbol = z.enum(watchSymbols);
const missing = () => new HttpError(404,'WATCHLIST_NOT_FOUND','Watchlist was not found.');

async function lists(db: Pick<PoolClient,'query'>, user: string, id?: string) {
  const result = await db.query<PkrWatchlist>(`
    SELECT w.id,w.name,ARRAY(SELECT symbol FROM pkr.watchlist_items i
      WHERE i.watchlist_id=w.id ORDER BY i.created_at,i.symbol) AS symbols
    FROM pkr.watchlists w WHERE user_id=$1 AND ($2::uuid IS NULL OR w.id=$2)
    ORDER BY w.created_at,w.id`,[user,id ?? null]);
  if (id && !result.rowCount) throw missing();
  return result.rows;
}

export function createPkrWatchRouter(pool: Pool) {
  const router = Router();
  router.use('/watchlists',requireAuth,async (_req,_res,next)=>{
    const ready = await pool.query("SELECT to_regclass('pkr.watchlists') IS NOT NULL AS installed");
    if (!ready.rows[0].installed) throw new HttpError(503,'WATCHLIST_UNAVAILABLE','PSX watchlists require database migration 016.');
    next();
  });
  router.get('/watchlists',async (req,res)=>{
    parse(z.strictObject({}),req.query);
    res.json({data:await lists(pool,req.auth!.user.id)});
  });
  router.get('/watchlists/:id',async (req,res)=>{
    res.json({data:(await lists(pool,req.auth!.user.id,parse(uuid,req.params.id)))[0]});
  });
  router.post('/watchlists',requireCsrf,async (req,res)=>{
    const input = parse(z.strictObject({name}),req.body);
    const user = req.auth!.user.id;
    try {
      const data = await atomic(pool,async db=>{
        const created = await db.query('INSERT INTO pkr.watchlists(user_id,name) VALUES ($1,$2) RETURNING id',[user,input.name]);
        const id = created.rows[0].id;
        await audit(db,user,'WATCHLIST_CREATE','pkr_watchlist',id);
        return (await lists(db,user,id))[0];
      });
      res.status(201).json({data});
    } catch (error) { uniqueConflict(error,'WATCHLIST_NAME_IN_USE','You already have a PSX watchlist with this name.'); }
  });

  async function modify(user:string,id:string,code:string,add:boolean) {
    return atomic(pool,async db=>{
      const owner = await db.query('SELECT id FROM pkr.watchlists WHERE user_id=$1 AND id=$2 FOR UPDATE',[user,id]);
      if (!owner.rowCount) throw missing();
      if (add && !['KSE100','KSEALL'].includes(code)) {
        const active = await db.query('SELECT id FROM pkr.assets WHERE symbol=$1 AND is_active',[code]);
        if (!active.rowCount) throw new HttpError(409,'ASSET_INACTIVE','This security is unavailable.');
      }
      const result = add
        ? await db.query('INSERT INTO pkr.watchlist_items(watchlist_id,symbol) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,code])
        : await db.query('DELETE FROM pkr.watchlist_items WHERE watchlist_id=$1 AND symbol=$2',[id,code]);
      if (!add && !result.rowCount) throw new HttpError(404,'WATCHLIST_ITEM_NOT_FOUND','Instrument was not found.');
      if (result.rowCount) {
        await db.query('UPDATE pkr.watchlists SET updated_at=now() WHERE user_id=$1 AND id=$2',[user,id]);
        await audit(db,user,add ? 'WATCHLIST_ADD_ITEM' : 'WATCHLIST_REMOVE_ITEM','pkr_watchlist',id);
      }
      return (await lists(db,user,id))[0];
    });
  }
  router.post('/watchlists/:id/items',requireCsrf,async (req,res)=>{
    const input = parse(z.strictObject({symbol}),req.body);
    res.json({data:await modify(req.auth!.user.id,parse(uuid,req.params.id),input.symbol,true)});
  });
  router.delete('/watchlists/:id/items/:symbol',requireCsrf,async (req,res)=>{
    res.json({data:await modify(req.auth!.user.id,parse(uuid,req.params.id),parse(symbol,req.params.symbol),false)});
  });
  return router;
}
