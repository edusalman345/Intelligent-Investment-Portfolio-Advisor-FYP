import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createPool } from '../../services/api/src/db/pool.js';
import { assertDifferentDatabases, assertDisposableConnection, disposableDatabaseName } from '../../services/api/src/db/test-safety.js';

const email = `university-qa-${randomUUID().slice(0, 8)}@example.test`;
const password = 'University fixture test passphrase';
const desktop = { width: 1440, height: 1000 };
const mobile = { width: 390, height: 844 };

async function capture(page: Page, module: string, filename: string) {
  await expect(page.locator('.loading-state')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  if (await page.locator('canvas').count()) await page.waitForTimeout(1200);
  if (!process.env.IIPA_SCREENSHOT_ROOT) return;
  const directory = resolve(process.env.IIPA_SCREENSHOT_ROOT, module);
  await mkdir(directory, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const dialogOpen = await page.getByRole('dialog').count() > 0;
  await page.screenshot({ path: resolve(directory, filename + '.png'), fullPage: !dialogOpen, animations: 'disabled' });
}

test.use({ viewport: desktop });

test('university QA preserves account, portfolio and market workspace behaviors', async ({ page }) => {
  test.skip(process.env.E2E_REAL_MARKET === '1', 'University captures use explicitly labelled synthetic market observations.');
  test.setTimeout(120000);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await capture(page, 'm1-auth', 'login-desktop');
  await page.setViewportSize(mobile);
  await capture(page, 'm1-auth', 'login-mobile');
  await page.setViewportSize(desktop);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('button', { name: 'Send reset instructions' })).toBeVisible();
  await capture(page, 'm1-auth', 'password-recovery-desktop');
  await page.goto('/register');
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  await capture(page, 'm1-auth', 'register-desktop');
  await page.getByLabel('Your name').fill('University Sample Investor');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Market explorer' })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Active sessions' })).toBeVisible();
  await capture(page, 'm1-auth', 'settings-desktop');
  await page.setViewportSize(mobile);
  await capture(page, 'm1-auth', 'settings-mobile');
  await page.setViewportSize(desktop);
  await page.getByRole('button', { name: 'Revoke', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await capture(page, 'm1-auth', 'session-revoke-desktop');
  await page.getByRole('button', { name: 'Keep session' }).click();

  await page.goto('/portfolios');
  await page.getByRole('button', { name: 'New portfolio', exact: true }).click();
  await page.getByLabel('Portfolio name').fill('University sample portfolio');
  await page.getByLabel('Description (optional)').fill('Synthetic fixture observations for demonstration');
  await capture(page, 'm2-portfolios', 'portfolio-create-desktop');
  await page.getByRole('dialog').getByRole('button', { name: 'Create portfolio' }).click();
  await expect(page.getByRole('heading', { name: 'University sample portfolio' })).toBeVisible();
  await page.getByRole('button', { name: 'Add transaction', exact: true }).first().click();
  await page.getByLabel('Transaction type').selectOption('BUY');
  await page.getByRole('combobox', { name: /^Asset/ }).selectOption('10000000-0000-4000-8000-000000000001');
  await page.getByLabel(/^Quantity/).fill('1.5');
  await page.getByLabel('Price per unit (USD)').fill('100');
  await capture(page, 'm2-portfolios', 'transaction-desktop');
  await page.getByRole('button', { name: 'Record transaction', exact: true }).click();
  await expect(page.getByText('DEMO VALUATION', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: '1.5', exact: true }).first()).toBeVisible();
  await capture(page, 'm2-portfolios', 'portfolio-detail-desktop');
  await page.setViewportSize(mobile);
  await capture(page, 'm2-portfolios', 'portfolio-detail-mobile');
  await page.setViewportSize(desktop);
  await page.goto('/watchlists');
  await page.getByRole('button', { name: 'New watchlist' }).click();
  await page.getByLabel('Watchlist name').fill('University sample watchlist');
  await page.getByRole('button', { name: 'Create watchlist', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'University sample watchlist' })).toBeVisible();
  await page.getByRole('button', { name: 'Add an asset' }).click();
  await page.getByLabel('Find an asset').fill('AAPL');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove AAPL from University sample watchlist' })).toBeVisible();
  await capture(page, 'm2-portfolios', 'watchlist-desktop');

  await page.goto('/markets');
  await page.getByRole('link', { name: 'Explore AAPL' }).click();
  await expect(page.getByRole('heading', { name: 'Apple Inc.', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Price observations' })).toBeVisible();
  await expect(page.getByText('Latest volume', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Market administration' })).toHaveCount(0);
  await capture(page, 'm3-markets', 'market-detail-desktop');
  await page.setViewportSize(mobile);
  await capture(page, 'm3-markets', 'market-detail-mobile');
  await page.setViewportSize(desktop);

  // Elevate only the generated fixture account in the isolated browser database.
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Required disposable browser database URL is missing.');
  assertDifferentDatabases(databaseUrl, process.env.TEST_DATABASE_URL);
  const databaseName = disposableDatabaseName(databaseUrl);
  const pool = createPool(databaseUrl);
  try {
    await assertDisposableConnection(pool, databaseName);
    const result = await pool.query("UPDATE users SET role='ADMIN' WHERE email=$1 RETURNING id", [email]);
    expect(result.rowCount).toBe(1);
  } finally { await pool.end(); }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Market administration' })).toBeVisible();
  await page.getByRole('button', { name: 'Refresh data' }).click();
  await expect(page.getByText(/Refresh for AAPL completed/)).toBeVisible();
  await capture(page, 'm3-markets', 'admin-refresh-desktop');
});
