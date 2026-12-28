import { randomBytes, randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { tokenHash } from '../../services/api/src/auth-context.js';
import { createPool } from '../../services/api/src/db/pool.js';
import { assertDifferentDatabases, assertDisposableConnection, disposableDatabaseName } from '../../services/api/src/db/test-safety.js';

// Give each browser a real session on the same disposable DB as the API.
export async function loginModuleUser(page: Page, role: 'ADMIN' | 'INVESTOR', id: string = randomUUID()) {
  const url = process.env.DATABASE_URL ?? '';
  const name = disposableDatabaseName(url);
  assertDifferentDatabases(url, process.env.TEST_DATABASE_URL);
  const pool = createPool(url);
  const token = randomBytes(32).toString('base64url');
  try {
    await assertDisposableConnection(pool, name);
    await pool.query(`WITH actor AS (
      INSERT INTO users(email, role, id) VALUES($1, $2, $5) RETURNING id
    ) INSERT INTO auth_sessions(user_id, token_hash, csrf_token, expires_at)
      SELECT id, $3, $4, now() + interval '15 minutes' FROM actor`,
    [`${randomUUID()}@example.test`, role, tokenHash(token), randomBytes(32).toString('base64url'),id]);
    await page.context().addCookies([{ name: 'ifms_session', value: token,
      url: 'http://localhost:5173', httpOnly: true, sameSite: 'Lax' }]);
  } finally { await pool.end(); }
}
