import { Router } from 'express';
import type { Pool, PoolClient } from 'pg';
import { Decimal } from 'decimal.js';
import { z } from 'zod';
import { HttpError, parse } from './errors.js';
import { requireAuth, requireCsrf } from './auth-context.js';
import { replayLedger } from './ledger.js';
import { fresh } from './psx-free.js';
import type { FreeMarket, Valuation } from '@ifms/contracts';
import type { LedgerEntry } from './ledger.js';
import { atomic, uniqueConflict, active, audit, fingerprint, uuid, name, description, occurredAt, notes, decimal, positive, quantity, portfolioSelect } from './portfolio.js';

type DB = Pick<PoolClient, 'query'>;
const common = { currency: z.literal('PKR'), occurredAt, idempotencyKey: uuid, notes };
const trade = z.object({ ...common, type: z.enum(['BUY', 'SELL']), assetId: uuid, quantity, price: positive, fees: decimal.default('0') }).strict();
const cash = z.object({ ...common, type: z.enum(['DEPOSIT', 'WITHDRAWAL', 'DIVIDEND', 'FEE']), assetId: uuid.nullable().optional(), amount: positive,
  fees: decimal.pipe(z.string().refine(value => new Decimal(value).isZero(), 'Cash movements use amount; fees must be zero.')).default('0') }).strict();
const transactionInput = z.union([trade, cash]);
const transactionSelect = `t.id, t.asset_id AS "assetId", a.symbol, t.transaction_type AS type, t.quantity::text, t.price::text, t.amount::text,
  t.currency, t.fees::text, t.occurred_at AS "occurredAt", t.notes, t.reverses_transaction_id AS "reversesTransactionId",
  EXISTS(SELECT 1 FROM pkr.transactions r WHERE r.reverses_transaction_id = t.id) AS reversed`;

async function ownPortfolio(db: DB, portfolioId: string, userId: string, lock = false) {
  const result = await db.query(`SELECT ${portfolioSelect} FROM pkr.portfolios WHERE id = $1 AND user_id = $2${lock ? ' FOR UPDATE' : ''}`, [portfolioId, userId]);
  if (!result.rowCount) throw new HttpError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio was not found.');
  return result.rows[0];
}
async function asset(db: DB, assetId: string): Promise<void> {
  const found = await db.query('SELECT currency, is_active FROM pkr.assets WHERE id = $1', [assetId]);
  if (!found.rowCount) throw new HttpError(404, 'ASSET_NOT_FOUND', 'Asset was not found.');
  if (!found.rows[0].is_active) throw new HttpError(409, 'ASSET_INACTIVE', 'This asset is no longer available.');
  if (found.rows[0].currency !== 'PKR') throw new HttpError(400, 'CURRENCY_UNSUPPORTED', 'This ledger supports PKR assets only.');
}
async function oneTransaction(db: DB, portfolioId: string, id: string) {
  const result = await db.query(`SELECT ${transactionSelect} FROM pkr.transactions t LEFT JOIN pkr.assets a ON a.id = t.asset_id
    WHERE t.portfolio_id = $1 AND t.id = $2`, [portfolioId, id]);
  return result.rows[0];
}
async function priorRequest(db: DB, portfolioId: string, key: string, fingerprint: string) {
  const prior = await db.query('SELECT id, request_fingerprint FROM pkr.transactions WHERE portfolio_id = $1 AND idempotency_key = $2', [portfolioId, key]);
  if (!prior.rowCount) return null;
  if (prior.rows[0].request_fingerprint !== fingerprint) throw new HttpError(409, 'IDEMPOTENCY_CONFLICT', 'That request key was already used for a different transaction.');
  return oneTransaction(db, portfolioId, prior.rows[0].id);
}
async function updateDerived(client: DB, portfolioId: string, userId: string): Promise<void> {
  const { positions } = replayLedger(await ledgerEntries(client, portfolioId));
  // Holdings are a materialized view of the append-only transaction ledger.
  await client.query('DELETE FROM pkr.holdings WHERE portfolio_id = $1', [portfolioId]);
  for (const [assetId, position] of positions) {
    if (position.quantity.isZero()) continue;
    const averageCost = position.costTotal.div(position.quantity);
    if (averageCost.gt('9999999999999999')) throw new HttpError(400, 'FINANCIAL_LIMIT', 'Average cost exceeds the supported demo limits.');
    await client.query(`INSERT INTO pkr.holdings(portfolio_id, asset_id, quantity, average_cost, cost_currency)
      VALUES($1,$2,$3,$4,'PKR')`, [portfolioId, assetId, position.quantity.toFixed(8), averageCost.toFixed(8)]);
  }
  await saveValuation(client, portfolioId);
  await client.query('UPDATE pkr.portfolios SET updated_at = NOW() WHERE id = $1 AND user_id = $2', [portfolioId, userId]);
}


type Feed = {market:FreeMarket; until:number};
type Reader = (user:{id:string;role:string})=>Promise<Feed | undefined>;
export function createPkrRouter(pool: Pool, read?: Reader): Router {
  const router = Router();
  router.use(requireAuth);
  router.get('/assets', async (_request,response) => {
    const result = await pool.query('SELECT id,symbol,name,asset_type AS "assetType",currency,exchange FROM pkr.assets WHERE is_active ORDER BY symbol');
    response.json({ data: result.rows });
  });
  router.get('/portfolios', async (request, response) => {
    const query = parse(z.object({ status: z.enum(['ACTIVE', 'ARCHIVED']).optional() }).strict(), request.query);
    const result = await pool.query(`SELECT ${portfolioSelect} FROM pkr.portfolios WHERE user_id = $1
      AND ($2::text IS NULL OR status = $2) ORDER BY CASE status WHEN 'ACTIVE' THEN 0 ELSE 1 END, updated_at DESC, id`, [request.auth!.user.id, query.status ?? null]);
    response.json({ data: result.rows });
  });
  router.post('/portfolios', requireCsrf, async (request, response) => {
    const input = parse(z.object({ name, description: description.optional(), baseCurrency: z.literal('PKR') }).strict(), request.body);
    try {
      const value = await atomic(pool, async client => {
        const created = await client.query(`INSERT INTO pkr.portfolios(user_id, name, description, base_currency) VALUES($1,$2,$3,$4) RETURNING ${portfolioSelect}`,
          [request.auth!.user.id, input.name, input.description || null, input.baseCurrency]);
        await saveValuation(client, created.rows[0].id);
        await audit(client, request.auth!.user.id, 'PORTFOLIO_CREATE', 'pkr_portfolio', created.rows[0].id); return created.rows[0];
      }); response.status(201).json({ data: value });
    } catch (error) { uniqueConflict(error, 'PORTFOLIO_NAME_IN_USE', 'An active portfolio with that name already exists.'); }
  });
  router.get('/portfolios/:id', async (request, response) => {
    response.json({ data: await ownPortfolio(pool, parse(uuid, request.params.id), request.auth!.user.id) });
  });
  router.patch('/portfolios/:id', requireCsrf, async (request, response) => {
    const id = parse(uuid, request.params.id);
    const input = parse(z.object({ name: name.optional(), description: description.optional(), baseCurrency: z.literal('PKR').optional() }).strict()
      .refine(value => Object.keys(value).length > 0, 'Provide at least one portfolio field.'), request.body);
    try {
      const value = await atomic(pool, async client => {
        active(await ownPortfolio(client, id, request.auth!.user.id, true));
        const result = await client.query(`UPDATE pkr.portfolios SET name = COALESCE($3,name), description = CASE WHEN $4 THEN $5 ELSE description END, updated_at = NOW()
          WHERE id = $1 AND user_id = $2 RETURNING ${portfolioSelect}`, [id, request.auth!.user.id, input.name ?? null, input.description !== undefined, input.description || null]);
        await audit(client, request.auth!.user.id, 'PORTFOLIO_UPDATE', 'pkr_portfolio', id); return result.rows[0];
      }); response.json({ data: value });
    } catch (error) { uniqueConflict(error, 'PORTFOLIO_NAME_IN_USE', 'An active portfolio with that name already exists.'); }
  });
  router.delete('/portfolios/:id', requireCsrf, async (request, response) => {
    const id = parse(uuid, request.params.id); parse(z.object({}).strict(), request.body ?? {});
    const value = await atomic(pool, async client => {
      await ownPortfolio(client, id, request.auth!.user.id, true);
      const result = await client.query(`UPDATE pkr.portfolios SET status = 'ARCHIVED', archived_at = COALESCE(archived_at,NOW()), updated_at = NOW()
        WHERE id = $1 AND user_id = $2 RETURNING ${portfolioSelect}`, [id, request.auth!.user.id]);
      await audit(client, request.auth!.user.id, 'PORTFOLIO_ARCHIVE', 'pkr_portfolio', id); return result.rows[0];
    }); response.json({ data: value });
  });

  router.get('/portfolios/:id/holdings', async (request, response) => {
    const id = parse(uuid, request.params.id); await ownPortfolio(pool, id, request.auth!.user.id);
    const result = await pool.query(`SELECT a.id AS "assetId", a.symbol, a.name, h.quantity::text, h.average_cost::text AS "averageCost", h.cost_currency AS "costCurrency"
      FROM pkr.holdings h JOIN pkr.assets a ON a.id = h.asset_id WHERE h.portfolio_id = $1 AND h.quantity > 0 ORDER BY a.symbol, a.id`, [id]);
    response.json({ data: result.rows });
  });
  router.get('/portfolios/:id/transactions', async (request, response) => {
    const id = parse(uuid, request.params.id); await ownPortfolio(pool, id, request.auth!.user.id);
    const query = parse(z.object({ limit: z.coerce.number().int().min(1).max(500).default(200), offset: z.coerce.number().int().min(0).max(1000000).default(0) }).strict(), request.query);
    const result = await pool.query(`SELECT ${transactionSelect} FROM pkr.transactions t LEFT JOIN pkr.assets a ON a.id = t.asset_id
      WHERE t.portfolio_id = $1 ORDER BY t.occurred_at DESC, t.created_at DESC, t.id DESC LIMIT $2 OFFSET $3`, [id, query.limit, query.offset]);
    response.json({ data: result.rows });
  });
  router.post('/portfolios/:id/transactions', requireCsrf, async (request, response) => {
    const id = parse(uuid, request.params.id); const input = parse(transactionInput, request.body);
    const isTrade = input.type === 'BUY' || input.type === 'SELL';
    const normalized = { type: input.type, assetId: input.assetId ?? null,
      quantity: isTrade ? new Decimal((input as z.infer<typeof trade>).quantity).toFixed(8) : null,
      price: isTrade ? new Decimal((input as z.infer<typeof trade>).price).toFixed(8) : null,
      amount: !isTrade ? new Decimal((input as z.infer<typeof cash>).amount).toFixed(8) : null,
      currency: input.currency, fees: new Decimal(input.fees).toFixed(8), occurredAt: new Date(input.occurredAt).toISOString(), notes: input.notes || null };
    const hash = fingerprint(normalized);
    const result = await atomic(pool, async client => {
      const portfolio = await ownPortfolio(client, id, request.auth!.user.id, true);
      const existing = await priorRequest(client, id, input.idempotencyKey, hash); if (existing) return { value: existing, created: false };
      active(portfolio); if (normalized.assetId) await asset(client, normalized.assetId);
      const inserted = await client.query(`INSERT INTO pkr.transactions(portfolio_id, asset_id, transaction_type, quantity, price, amount, currency, fees, occurred_at, notes, idempotency_key, request_fingerprint)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [id, normalized.assetId, normalized.type, normalized.quantity, normalized.price, normalized.amount, normalized.currency, normalized.fees, normalized.occurredAt, normalized.notes, input.idempotencyKey, hash]);
      await updateDerived(client, id, request.auth!.user.id);
      await audit(client, request.auth!.user.id, 'TRANSACTION_CREATE', 'pkr_transaction', inserted.rows[0].id);
      return { value: await oneTransaction(client, id, inserted.rows[0].id), created: true };
    }); response.status(result.created ? 201 : 200).json({ data: result.value });
  });
  router.post('/portfolios/:id/transactions/:transactionId/reverse', requireCsrf, async (request, response) => {
    const id = parse(uuid, request.params.id); const targetId = parse(uuid, request.params.transactionId);
    const input = parse(z.object({ idempotencyKey: uuid, occurredAt: occurredAt.optional(), notes }).strict(), request.body);
    const hash = fingerprint({ type: 'REVERSAL', targetId, occurredAt: input.occurredAt ? new Date(input.occurredAt).toISOString() : null, notes: input.notes || null });
    const result = await atomic(pool, async client => {
      const portfolio = await ownPortfolio(client, id, request.auth!.user.id, true);
      const existing = await priorRequest(client, id, input.idempotencyKey, hash); if (existing) return { value: existing, created: false };
      active(portfolio);
      const target = await oneTransaction(client, id, targetId);
      if (!target) throw new HttpError(404, 'TRANSACTION_NOT_FOUND', 'Transaction was not found.');
      if (target.type === 'REVERSAL' || target.reversed) throw new HttpError(409, 'REVERSAL_INVALID', 'This transaction cannot be reversed.');
      const date = input.occurredAt ? new Date(input.occurredAt) : new Date();
      if (date.getTime() < new Date(target.occurredAt).getTime()) throw new HttpError(400, 'REVERSAL_DATE_INVALID', 'A reversal cannot occur before its original transaction.');
      const inserted = await client.query(`INSERT INTO pkr.transactions(portfolio_id, transaction_type, currency, fees, occurred_at, notes, idempotency_key, request_fingerprint, reverses_transaction_id)
        VALUES($1,'REVERSAL','PKR',0,$2,$3,$4,$5,$6) RETURNING id`, [id, date, input.notes || null, input.idempotencyKey, hash, targetId]);
      await updateDerived(client, id, request.auth!.user.id);
      await audit(client, request.auth!.user.id, 'TRANSACTION_REVERSE', 'pkr_transaction', inserted.rows[0].id);
      return { value: await oneTransaction(client, id, inserted.rows[0].id), created: true };
    }); response.status(result.created ? 201 : 200).json({ data: result.value });
  });
  router.get('/portfolios/:id/valuation', async (request, response) => {
    const id = parse(uuid, request.params.id); await ownPortfolio(pool, id, request.auth!.user.id);
    response.set('Cache-Control','private, no-store');
    const feed = await read?.(request.auth!.user).catch(()=>undefined);
    response.json({ data: await valuePortfolio(pool, id, feed) });
  });
  router.get('/portfolios/:id/valuation/history', async (request, response) => {
    const id = parse(uuid, request.params.id); await ownPortfolio(pool, id, request.auth!.user.id);
    const query = parse(z.object({ limit: z.coerce.number().int().min(1).max(500).default(200) }).strict(), request.query);
    const result = await pool.query(`SELECT id, details FROM (SELECT id, details, as_of FROM pkr.portfolio_valuation_snapshots
      WHERE portfolio_id = $1
      ORDER BY as_of DESC LIMIT $2) recent ORDER BY as_of`, [id, query.limit]);
    response.json({ data: result.rows.map(row => ({ id: row.id, ...row.details })) });
  });

  return router;
}

// Recorded execution prices are costs only. No archive or market provider access.
async function ledgerEntries(db: DB, id: string) {
  const result = await db.query<LedgerEntry>(`SELECT id,asset_id AS "assetId",transaction_type AS type,
    quantity::text,price::text,amount::text,fees::text,reverses_transaction_id AS "reversesTransactionId"
    FROM pkr.transactions WHERE portfolio_id=$1 ORDER BY occurred_at,created_at,id`,[id]);
  return result.rows;
}

async function valuePortfolio(db: DB, id: string, feed?: Feed): Promise<Valuation> {
  const { cash, positions } = replayLedger(await ledgerEntries(db,id));
  const catalog = await db.query<{ id:string; symbol:string }>('SELECT id,symbol FROM pkr.assets ORDER BY symbol');
  return delayedValue({cash,positions},catalog.rows,feed);
}

export function delayedValue(ledger: ReturnType<typeof replayLedger>,
  catalog: readonly {id:string;symbol:string}[], feed?: Feed, now = new Date()): Valuation {
  const quotes = new Map<string,EligibleQuote>();
  let expires = feed?.until ?? 0;
  if (feed && feed.until > now.getTime()) for (const asset of catalog) {
    if (!ledger.positions.has(asset.id)) continue;
    const rows = feed.market.rows.filter(r=>r.symbol===asset.symbol && r.unit==='PKR');
    const row = rows[0];
    if (!row || rows.length!==1) continue;
    const collected = Date.parse(row.collectedAt);
    if (!Number.isFinite(collected) || collected>now.getTime() || collected+60000<=now.getTime()) continue;
    const stale = row.freshness!=='delayed' || !fresh(row,now.getTime()) || feed.market.unavailable.includes(asset.symbol);
    expires = Math.min(expires,collected+60000,stale ? Infinity : Date.parse(row.asOf)+86400000);
    quotes.set(asset.id,{symbol:asset.symbol,currency:'PKR',price:row.value,asOf:row.asOf,source:'PSX Lens',stale});
  }
  const result = calculatePkr(ledger,catalog,quotes,now);
  if (quotes.size) result.expiresAt = new Date(expires).toISOString();
  return result;
}

// Transaction snapshots call valuePortfolio without the transient feed.
const percent = (gain:Decimal,cost:Decimal) => cost.gt(0) ? gain.times(100).div(cost).toFixed(2) : null;
// Callers must supply valuation-eligible quotes keyed by independent ledger asset ID.
type EligibleQuote = {price:string; symbol:string; currency:'PKR'; source:string; asOf:string; stale:boolean};
export function calculatePkr({cash,positions}: ReturnType<typeof replayLedger>,
  catalog: readonly {id:string;symbol:string}[], quotes: ReadonlyMap<string,EligibleQuote> = new Map(),
  now = new Date()): Valuation {
  const names = new Map(catalog.map(row=>[row.id,row.symbol]));
  let total = new Decimal(0), pnl = new Decimal(0), cost = new Decimal(0), unpriced = 0, stale = 0;
  const lines:Valuation['positions'] = [];
  for (const [assetId,position] of positions) {
    if (position.quantity.isZero()) continue;
    const symbol = names.get(assetId);
    const q = quotes.get(assetId);
    const valid = q && q.currency==='PKR' && q.symbol===symbol && q.source.trim() &&
      /^\d{1,16}(?:\.\d{1,8})?$/.test(q.price) && new Decimal(q.price).gt(0) &&
      Number.isFinite(Date.parse(q.asOf)) && Date.parse(q.asOf)<=now.getTime() ? q : null;
    const priced = valid && !valid.stale ? valid : null;
    const market = priced ? position.quantity.times(priced.price) : null;
    const gain = market?.minus(position.costTotal) ?? null;
    if (market && gain) {
      total = total.plus(market);
      pnl = pnl.plus(gain);
      cost = cost.plus(position.costTotal);
    } else unpriced++;
    if (valid?.stale) stale++;
    lines.push({assetId,symbol:symbol ?? 'Unavailable',quantity:position.quantity.toFixed(8),
      unrealizedPct:gain ? percent(gain,position.costTotal) : null,price:priced?.price ?? null,marketValue:market?.toFixed(8) ?? null,unrealizedPnl:gain?.toFixed(8) ?? null,
      source:valid?.source ?? null,asOf:valid?.asOf ?? null,isStale:!!valid?.stale,isDemo:false});
  }
  return {asOf:now.toISOString(),baseCurrency:'PKR',totalMarketValue:total.toFixed(8),
    cashValue:cash.toFixed(8),totalValue:cash.plus(total).toFixed(8),
    unrealizedPct:unpriced ? null : percent(pnl,cost),unrealizedPnl:unpriced ? null : pnl.toFixed(8),unpricedPositionCount:unpriced,
    stalePositionCount:stale,isDemo:false,positions:lines};
}

async function saveValuation(db: DB, id: string) {
  const value = await valuePortfolio(db,id);
  await db.query(`INSERT INTO pkr.portfolio_valuation_snapshots
    (portfolio_id,as_of,total_market_value,cash_value,unpriced_position_count,base_currency,details)
    VALUES ($1,clock_timestamp(),0,$2,$3,'PKR',$4)`,[id,value.cashValue,value.unpricedPositionCount,value]);
}
