import assert from 'node:assert/strict';
import { test } from 'node:test';
import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { createSentimentRouter } from '../src/sentiment.js';

test('headline inference requires authentication, excludes synthetic feeds and fails closed', async () => {
  const app = express();
  let authenticated = false;
  let queries = 0;
  const pool = { query() { queries++; return {rows: []}; } } as unknown as Pool;
  app.use((req, _res, next) => {
    if (authenticated) req.auth = {} as NonNullable<typeof req.auth>;
    next();
  });
  app.use(createSentimentRouter(pool));
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error.status).json({code:error.code});
  };
  app.use(errors);
  const get = () => request(app).get('/intelligence/sentiment');
  await get().expect(401);
  authenticated = true;
  process.env.NODE_ENV = 'test';
  process.env.IIPA_SENTIMENT_MODEL = 'invalid-relative-path';
  process.env.IIPA_NEWS_MODE = 'synthetic';
  await get().expect(200, {data:null});
  assert.equal(queries, 0);
  process.env.IIPA_NEWS_MODE = 'world-bank-pk';
  await get().expect(503, {code:'MODEL_UNAVAILABLE'});
  process.env.NODE_ENV = 'production';
  await get().expect(200, {data:null});
});
