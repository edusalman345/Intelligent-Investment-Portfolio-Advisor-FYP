import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Page } from '@playwright/test';

const canonicalTitle = 'Energy import-cost scenarios in a sample sector briefing';
const duplicateTitle = 'Sample energy briefing revisits import-cost scenarios';
const previewLabel = 'Design preview · synthetic data';

async function openFixtureSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const requests: string[] = [];
  const session: Session = {
    user: role === null ? null : {
      id: 'e8012335-f168-424f-bf0f-3d50ac8ce85c',
      email: 'news-preview@example.test',
      displayName: role === 'ADMIN' ? 'Sample Operator' : 'Sample Investor',
      role,
      status: 'ACTIVE',
      timezone: 'Asia/Karachi',
      hasPassword: true,
      googleLinked: false,
    },
    csrfToken: null,
    googleConfigured: false,
  };
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const method = request.method();
    const path = new URL(request.url()).pathname;
    if (method === 'GET' && path === '/api/v1/auth/session') {
      await route.fulfill({ json: { data: session } });
      return;
    }
    requests.push(`${method} ${path}`);
    await route.abort();
  });
  return requests;
}

async function screenshot(page: Page, name: string) {
  if (process.env.IIPA_NEWS_SCREENSHOTS !== '1') return;
  const directory = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm5-news');
  await mkdir(directory, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(directory, name), fullPage: true, animations: 'disabled', timeout: 10000 });
}

test.describe('M5 news on desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('protected news redirects an anonymous viewer to sign in', async ({ page }) => {
    const requests = await openFixtureSession(page, null);
    await page.goto('/news');
    await expect(page).toHaveURL(/\/login$/);
    expect(requests).toEqual([]);
  });

  test('investor navigates from Modules, filters news and reviews grouped source reports', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open News preview', exact: true }).click();
    await expect(page).toHaveURL(/\/news$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Financial news' })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    const canonical = page.getByRole('link', { name: canonicalTitle, exact: true });
    await expect(canonical).toHaveCount(1);
    await expect(page.getByRole('link', { name: duplicateTitle, exact: true })).toHaveCount(0);
    await screenshot(page, 'news-feed-desktop.png');

    await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Energy' });
    await page.getByRole('combobox', { name: 'Source', exact: true }).selectOption({ label: 'Sample Economy Wire' });
    const assets = page.getByRole('combobox', { name: 'Asset', exact: true });
    const asset = await assets.locator('option').filter({ hasText: /\bPSO\b/ }).getAttribute('value');
    expect(asset).toBeTruthy();
    await assets.selectOption(asset!);
    await page.getByLabel('From date', { exact: true }).fill('2026-12-12');
    await page.getByLabel('To date', { exact: true }).fill('2026-12-12');
    await expect(canonical).toBeVisible();

    await page.getByLabel('To date', { exact: true }).fill('2026-12-13');
    await page.getByLabel('From date', { exact: true }).fill('2026-12-13');
    await expect(canonical).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await expect(page.getByLabel('From date', { exact: true })).toHaveValue('');
    await expect(page.getByLabel('To date', { exact: true })).toHaveValue('');
    await expect(canonical).toBeVisible();

    const group = page.getByText('1 duplicate report', { exact: true }).first();
    await group.focus();
    await group.press('Enter');
    await expect(page.getByText(duplicateTitle, { exact: true })).toBeVisible();
    await canonical.click();
    await expect(page.getByRole('heading', { level: 1, name: canonicalTitle })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Publication metadata' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Related PSX assets' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Source reports' })).toBeVisible();
    await expect(page.getByText(duplicateTitle, { exact: true })).toBeVisible();
    await screenshot(page, 'news-article-desktop.png');
    await page.getByRole('link', { name: 'Back to news', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Financial news' })).toBeVisible();

    await page.goto('/news/operations');
    await expect(page.getByRole('heading', { name: 'Operator access required' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Simulate collection' })).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test('operator can inspect sources and simulate a collection run locally', async ({ page }) => {
    const requests = await openFixtureSession(page, 'ADMIN');
    await page.goto('/news/operations');
    await expect(page.getByRole('heading', { level: 1, name: 'News operations' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'News sources', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Collection runs', exact: true })).toBeVisible();
    const runs = page.getByRole('table', { name: 'News collection run history' });
    await expect(runs).toBeVisible();
    const count = await runs.getByRole('row').count();
    await page.getByRole('combobox', { name: 'News source', exact: true }).selectOption({ label: 'Sample Market Desk' });
    await page.getByRole('button', { name: 'Simulate collection' }).click();
    await expect(page.getByText('Collection completed.', { exact: true })).toBeVisible();
    await expect(runs.getByRole('row')).toHaveCount(count + 1);
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await screenshot(page, 'news-operations-desktop.png');
    expect(requests).toEqual([]);
  });
});

test.describe('M5 news on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('renders the feed and filters without horizontal page overflow', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/news');
    await expect(page.getByRole('heading', { level: 1, name: 'Financial news' })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Category', exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await screenshot(page, 'news-feed-mobile.png');
    expect(requests).toEqual([]);
  });
});
