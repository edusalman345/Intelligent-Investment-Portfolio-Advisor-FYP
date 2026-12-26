import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Page } from '@playwright/test';

async function interceptSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const unexpected: string[] = [];
  const portfolioReads: string[] = [];
  let allowM2 = false;
  const session: Session = {
    user: role ? {
      id: 'a801a272-5427-4d93-8298-86007702376b',
      email: 'risk-preview@example.test',
      displayName: 'Sample Investor',
      role,
      status: 'ACTIVE',
      timezone: 'Asia/Karachi',
      hasPassword: true,
      googleLinked: false,
    } : null,
    csrfToken: null,
    googleConfigured: false,
  };
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'GET' && path === '/api/v1/auth/session') {
      await route.fulfill({ json: { data: session } });
    } else if (allowM2 && request.method() === 'GET' && path === '/api/v1/portfolios') {
      portfolioReads.push(path);
      await route.fulfill({ json: { data: [] } });
    } else {
      unexpected.push(`${request.method()} ${path}`);
      await route.abort();
    }
  });
  return { unexpected, portfolioReads, permitM2: () => { allowM2 = true; } };
}

async function capture(page: Page, filename: string) {
  if (process.env.IIPA_M8_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm8-risk');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, filename), fullPage: true, animations: 'disabled', timeout: 10000 });
}

const portfolio = (page: Page) => page.getByRole('combobox', { name: 'Owned sample portfolio' });

test.describe('M8 Portfolio Risk on desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('guards the six preview routes', async ({ page }) => {
    const { unexpected } = await interceptSession(page, null);
    for (const section of ['', '/allocation', '/concentration', '/volatility', '/exposure', '/indicators']) {
      await page.goto(`/risk${section}`);
      await expect(page).toHaveURL(/\/login$/);
    }
    expect(unexpected).toEqual([]);
  });

  test('opens the overview, scopes portfolio changes and reaches M2', async ({ page }) => {
    const mock = await interceptSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open Portfolio Risk preview' }).click();
    await expect(page.getByRole('heading', { name: 'Portfolio Risk Overview', level: 1 })).toBeVisible();
    await expect(page.getByText('Design preview · synthetic data')).toBeVisible();
    await expect(page.getByText('3 of 3 holdings priced')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Allocation summary' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Analysis coverage' })).toBeVisible();
    await capture(page, 'risk-overview-desktop.png');

    await portfolio(page).selectOption('growth');
    await expect(page.getByText('1 of 2 holdings priced')).toBeVisible();
    await expect(page.getByText('Stale snapshot', { exact: true })).toBeVisible();
    await expect(page.getByText('Partially priced')).toBeVisible();
    await page.goto('/risk?portfolio=foreign-account');
    await expect(page.getByText('This sample portfolio is unavailable in your session.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Allocation summary' })).toHaveCount(0);

    await portfolio(page).selectOption('energy-income');
    mock.permitM2();
    await page.getByRole('link', { name: 'Open M2 Portfolios' }).click();
    await expect(page).toHaveURL(/\/portfolios$/);
    await expect(page.getByRole('heading', { name: 'A home for your investments.' })).toBeVisible();
    await expect.poll(() => [...new Set(mock.portfolioReads)]).toEqual(['/api/v1/portfolios']);
    expect(mock.unexpected).toEqual([]);
  });

  test('RISK-01 switches allocation displays and inspects exact holdings and the market example', async ({ page }) => {
    const { unexpected } = await interceptSession(page, 'INVESTOR');
    await page.goto('/risk/allocation');
    await expect(page.getByRole('img', { name: 'Sample asset allocation by priced value' })).toBeVisible();
    await capture(page, 'risk-allocation-chart-desktop.png');
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    const holdings = page.getByRole('table', { name: 'Allocation by PSX holding' });
    await expect(holdings.getByText('28%', { exact: true })).toBeVisible();
    await expect(holdings.getByText('14.4%', { exact: true })).toBeVisible();
    await holdings.getByRole('link', { name: /^OGDC/ }).click();
    await expect(page.getByRole('heading', { name: 'Holding details · PSX:OGDC' })).toBeVisible();
    await capture(page, 'risk-allocation-table-desktop.png');
    await page.getByRole('link', { name: 'Open OGDC sample market history' }).click();
    await expect(page).toHaveURL(/\/modules\/preview$/);
    await expect(page.getByRole('heading', { name: 'Daily closing prices' })).toBeVisible();
    await page.goBack();
    await portfolio(page).selectOption('growth');
    await expect(holdings.getByText('100%', { exact: true })).toBeVisible();
    await expect(holdings.getByText('Unpriced', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Holding details/ })).toHaveCount(0);
    await capture(page, 'risk-allocation-unpriced-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('RISK-02 ranks holdings and limits concentration when coverage is incomplete', async ({ page }) => {
    const { unexpected } = await interceptSession(page, 'ADMIN');
    await page.goto('/risk/concentration');
    const ranking = page.getByRole('table', { name: 'Holdings ranked by priced share' });
    await expect(ranking.getByRole('row').nth(1)).toContainText('HBL');
    await expect(page.getByText('Largest sector share')).toBeVisible();
    await capture(page, 'risk-concentration-desktop.png');
    await page.getByRole('link', { name: 'Commercial Banks', exact: true }).click();
    await expect(page).toHaveURL(/\/risk\/exposure.*sector=banking/);
    await expect(page.getByRole('table', { name: 'Asset exposure from the selected portfolio' }).getByRole('row')).toHaveCount(2);
    await page.goBack();
    await portfolio(page).selectOption('growth');
    await expect(page.getByText('Insufficient pricing coverage for whole-portfolio concentration.', { exact: false })).toBeVisible();
    await expect(ranking.getByRole('row').nth(1)).toContainText('LUCK');
    expect(unexpected).toEqual([]);
  });

  test('RISK-03 changes windows and handles insufficient returns', async ({ page }) => {
    const { unexpected } = await interceptSession(page, 'INVESTOR');
    await page.goto('/risk/volatility');
    await expect(page.getByRole('img', { name: 'Simulated portfolio volatility for 5 trading sessions' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Historical window' }).selectOption('10-sessions');
    await expect(page.getByRole('img', { name: 'Simulated portfolio volatility for 10 trading sessions' })).toBeVisible();
    await expect(page.getByText('10 of 10', { exact: true })).toBeVisible();
    await page.getByText('View volatility data table').click();
    await expect(page.getByRole('table', { name: 'Simulated daily volatility observations' }).getByRole('row')).toHaveCount(11);
    await capture(page, 'risk-volatility-desktop.png');
    await portfolio(page).selectOption('growth');
    await expect(page.getByText('2 of 10', { exact: true })).toBeVisible();
    await expect(page.getByText('Insufficient historical returns for this window.', { exact: false })).toBeVisible();
    await expect(page.getByRole('img', { name: /Simulated portfolio volatility for/ })).toHaveCount(0);
    await capture(page, 'risk-volatility-insufficient-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('RISK-04 compares scoped exposure and follows exact M7 links', async ({ page }) => {
    const { unexpected } = await interceptSession(page, 'INVESTOR');
    await page.goto('/risk/exposure');
    await page.getByRole('combobox', { name: 'Compare portfolio' }).selectOption('growth');
    const compare = page.getByRole('table', { name: 'Sector exposure comparison' });
    await expect(compare.getByRole('columnheader', { name: 'Sample Growth' })).toBeVisible();
    await expect(compare.getByRole('row').filter({ hasText: 'Technology' })).toContainText('Unavailable');

    await page.getByRole('combobox', { name: 'PSX asset' }).selectOption('PSO');
    const holdings = page.getByRole('table', { name: 'Asset exposure from the selected portfolio' });
    await expect(holdings.getByRole('row')).toHaveCount(2);
    await page.getByRole('combobox', { name: 'M7 event' }).selectOption('energy-briefing');
    await expect(page.getByRole('link', { name: 'Sample PSO volume observation', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'PSO · Direct', exact: true })).toHaveAttribute('href', '/relevance/assets?event=energy-briefing&asset=PSO');
    await expect(page.getByRole('link', { name: 'OGDC · Indirect', exact: true })).toHaveCount(0);
    await capture(page, 'risk-exposure-desktop.png');
    await page.getByRole('combobox', { name: 'Sector', exact: true }).selectOption('banking');
    await expect(page.getByText('No holdings match these asset and sector filters.')).toBeVisible();
    await expect(page.getByText('No supported M7 event exposures match the selected filters.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Sector', exact: true }).selectOption('energy');
    await page.getByRole('link', { name: 'Open M7 portfolio evidence' }).click();
    await expect(page).toHaveURL(/\/relevance\/portfolio\?portfolio=energy-income&event=energy-briefing$/);
    await expect(page.getByRole('heading', { name: 'Matched portfolio exposure' })).toBeVisible();
    expect(unexpected).toEqual([]);
  });

  test('RISK-05 distinguishes snapshot and simulated metrics with timestamps and limitations', async ({ page }) => {
    const { unexpected } = await interceptSession(page, 'INVESTOR');
    await page.goto('/risk/indicators');
    await expect(page.getByText('Simulated indicator', { exact: true })).toBeVisible();
    await expect(page.getByText('Snapshot characteristic', { exact: true })).toHaveCount(2);
    await expect(page.getByText('Confidence unavailable', { exact: true })).toBeVisible();
    await expect(page.getByText('1.8%', { exact: true })).toBeVisible();
    await capture(page, 'risk-indicators-desktop.png');
    await portfolio(page).selectOption('growth');
    await expect(page.getByText('Unavailable', { exact: true })).toHaveCount(2);
    await expect(page.locator('time[datetime="2026-12-04T10:00:00Z"]')).toHaveCount(4);
    expect(unexpected).toEqual([]);
  });
});

test('M8 mobile sections and accessible data stay within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { unexpected } = await interceptSession(page, 'INVESTOR');
  await page.goto('/risk');
  const nav = page.getByRole('navigation', { name: 'Portfolio Risk sections' });
  for (const tab of ['Overview', 'Allocation', 'Concentration', 'Volatility', 'Exposure', 'Risk indicators']) {
    await nav.getByRole('link', { name: tab, exact: true }).click();
    await expect(nav.getByRole('link', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: 'Sample Energy & Income', exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    if (tab === 'Allocation') {
      await expect(page.getByRole('img', { name: 'Sample asset allocation by priced value' })).toBeVisible();
      await capture(page, 'risk-allocation-mobile.png');
      await page.getByRole('button', { name: 'Table', exact: true }).click();
      await expect(page.getByRole('table', { name: 'Allocation by PSX holding' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
  }
  await portfolio(page).selectOption('growth');
  await expect(page.getByText('Partially priced')).toBeVisible();
  await capture(page, 'risk-indicators-warning-mobile.png');
  expect(unexpected).toEqual([]);
});
