import pg from 'pg';
import { Router } from 'express';
import { z } from 'zod';
import type { PsxArchive } from '@ifms/contracts';
import type { AppConfig } from './config.js';
import { requireAdmin } from './auth-context.js';
import { HttpError, parse } from './errors.js';

const day = z.iso.date().refine(value => value >= '0001-01-01');
const selection = z.strictObject({ asset: z.uuid().optional(), from: day.optional(), to: day.optional() })
  .refine(({from,to}) => !from || !to || from <= to, 'The start must not follow the end.');

export function localReader(config: AppConfig, env = process.env) {
  if (!env.PSX_READER_DATABASE) return;
  const test = config.nodeEnv === 'test';
  const port = Number(env.PSX_READER_PORT);
  if ((!test && config.nodeEnv !== 'development') || config.host !== '127.0.0.1' ||
      !/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(config.frontendOrigin) ||
      config.trustProxyLoopback || !z.uuid().safeParse(env.PSX_READER_ACCOUNT).success ||
      !Number.isInteger(port) || port < 1024 || port > 65535 || !env.PSX_READER_PASSWORD ||
      !(test ? /^psx_[a-f0-9]{32}_test$/ : /^psx_academic$/).test(env.PSX_READER_DATABASE)) {
    throw new Error('Invalid local archive configuration.');
  }
  return { account: env.PSX_READER_ACCOUNT, pool: new pg.Pool({
    host:'127.0.0.1', port, database:env.PSX_READER_DATABASE, user:test ? 'c1_reader' : 'psx_local_reader',
    password:env.PSX_READER_PASSWORD, max:2, connectionTimeoutMillis:3000, statement_timeout:5000,
    options:'-c default_transaction_read_only=on', ssl:false,
  }) };
}

export async function readArchive(pool: pg.Pool, asset?: string, from?: string, to?: string): Promise<PsxArchive> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
    await client.query('SET LOCAL ROLE psx_reader');
    // One statement keeps catalog and observations on the same release snapshot.
    const result = await client.query<PsxArchive>(`
      WITH catalog AS (
        SELECT DISTINCT asset_id AS id,symbol,series_code AS series,synthetic
        FROM psx_private.extended_archive ORDER BY symbol,asset_id
      ), bars AS (
        SELECT to_char(trading_date,'YYYY-MM-DD') AS date,close::text,volume::text
        FROM psx_private.extended_archive
        WHERE asset_id=coalesce($1::uuid,(SELECT id FROM catalog ORDER BY symbol,id LIMIT 1))
          AND ($2::date IS NULL OR trading_date >= $2::date)
          AND ($3::date IS NULL OR trading_date <= $3::date)
        ORDER BY trading_date DESC LIMIT 1500
      )
      SELECT coalesce((SELECT json_agg(c ORDER BY symbol,id) FROM catalog c),'[]') AS instruments,
             coalesce((SELECT json_agg(b ORDER BY date DESC) FROM bars b),'[]') AS observations
    `, [asset ?? null, from ?? null, to ?? null]);
    await client.query('COMMIT');
    return result.rows[0]!;
  } finally {
    client.release(true);
  }
}

export function archiveRouter(reader: ReturnType<typeof localReader>) {
  const router = Router();
  router.get('/market/psx-history', requireAdmin, async (req,res) => {
    res.set('Cache-Control','private, no-store');
    const { asset, from, to } = parse(selection, req.query);
    if (!reader || req.auth?.user.id !== reader.account) {
      res.json({data:null});
      return;
    }
    try {
      res.json({data:await readArchive(reader.pool, asset, from, to)});
    } catch {
      throw new HttpError(503,'HISTORY_UNAVAILABLE','Historical observations are unavailable.');
    }
  });
  router.get('/intelligence/psx-report', requireAdmin, async (req,res) => {
    res.set('Cache-Control','private, no-store');
    if (!reader || req.auth?.user.id !== reader.account) {
      res.json({data:null});
      return;
    }
    const { all } = parse(z.strictObject({ all:z.literal('1').optional() }), req.query);
    const client = await reader.pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
      await client.query('SET LOCAL ROLE psx_reader');
      const result = await client.query(`SELECT report FROM psx_private.extended_reports
        ORDER BY (report->>'symbol'='OGDC') DESC,report->>'symbol',asset_id`);
      await client.query('COMMIT');
      res.json({data:all ? result.rows.map(row=>row.report) : result.rows[0]?.report ?? null});
    } catch {
      throw new HttpError(503,'HISTORY_UNAVAILABLE','Historical reports are unavailable. Retry later.');
    } finally {
      client.release(true);
    }
  });
  return router;
}
