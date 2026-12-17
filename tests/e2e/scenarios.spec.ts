import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

async function session(page: Page, authenticated = true) {
  const unexpected: string[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/auth/session' && route.request().method() === 'GET') {
      await route.fulfill({ json: { data: { user: authenticated ? {
        id: 'scenario-viewer', email: 'preview@example.test', displayName: 'Sample Investor', role: 'INVESTOR',
        status: 'ACTIVE', timezone: 'Asia/Karachi', hasPassword: true, googleLinked: false,
      } : null, csrfToken: null, googleConfigured: false } } });
      return;
    }
    unexpected.push(path);
    await route.abort();
  });
  return unexpected;
}

async function capture(page: Page, name: string) {
  if (process.env.IIPA_M10_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm10-scenarios');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, name + '.png'), fullPage: true, animations: 'disabled' });
}

test.use({ viewport: { width: 1440, height: 1000 } });

test('Scenario Lab requires authentication and scopes portfolio and scenario deep links', async ({ page }) => {
  const requests = await session(page, false);
  await page.goto('/scenarios/results');
  await expect(page).toHaveURL(/\/login$/);
  expect(requests).toEqual([]);
});

test('opens the overview, shows partial coverage and refuses unknown portfolios', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/modules');
  await page.getByRole('link', { name: 'Open Scenario Lab preview' }).click();
  await expect(page.getByRole('heading', { name: 'Scenario Lab Overview' })).toBeVisible();
  await expect(page.getByText('PKR 1,000,000', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open M2 Portfolios' })).toHaveAttribute('href', '/portfolios');
  await expect(page.getByRole('link', { name: 'Open M8 Risk Analysis' })).toHaveAttribute('href', '/risk/exposure?portfolio=energy-income');
  await capture(page, 'scenario-overview-desktop');
  await page.getByRole('combobox', { name: 'Owned sample portfolio' }).selectOption('growth');
  await expect(page.getByText('Partially priced baseline. Missing prices for SYS.')).toBeVisible();
  await expect(page.getByText('Stale', { exact: true })).toBeVisible();
  await capture(page, 'scenario-partial-baseline-desktop');
  await page.goto('/scenarios/results?portfolio=unknown&scenario=sample-market');
  await expect(page.getByText('This sample portfolio is unavailable in your session.')).toBeVisible();
  expect(requests).toEqual([]);
});

test('SCEN-01 edits, validates and previews what-if rows', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/scenarios/builder');
  await page.getByRole('button', { name: 'Load market −5% example' }).click();
  await page.getByRole('button', { name: 'Add assumption' }).click();
  const second = page.getByRole('group', { name: 'Assumption 2' });
  await second.getByRole('combobox', { name: 'Scope' }).selectOption('asset');
  await second.getByRole('combobox', { name: 'PSX asset' }).selectOption('PSO');
  await second.getByLabel('Percent change (%)').fill('-102');
  await page.getByRole('button', { name: 'Preview assumptions' }).click();
  await expect(page.getByRole('alert')).toContainText('outside the permitted');
  await expect(page.getByRole('alert')).toContainText('Overlapping assumptions for PSO');
  await expect(page.getByRole('button', { name: 'Run scenario' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove assumption 2' }).click();
  await page.getByRole('button', { name: 'Preview assumptions' }).click();
  await expect(page.getByRole('table', { name: 'Hypothetical assumptions' })).toContainText('PSO, OGDC, HBL');
  await capture(page, 'scenario-builder-desktop');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Scenario simulation pending' })).toBeVisible();
  await expect(page.getByText('PKR 950,000', { exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});

test('SCEN-02 and SCEN-04 review stress, compare exposure and follow M7 evidence', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/scenarios/stress');
  await page.getByRole('button', { name: 'Load Energy −10% example' }).click();
  await page.getByRole('button', { name: 'Preview assumptions' }).click();
  await expect(page.getByRole('table', { name: 'Hypothetical assumptions' })).toContainText('PSO, OGDC');
  await capture(page, 'scenario-stress-desktop');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByText('PKR 957,600', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open related M7 event evidence' })).toHaveAttribute('href', '/relevance/portfolio?portfolio=energy-income&event=energy-briefing');
  await page.getByRole('link', { name: 'Compare exposures' }).click();
  await expect(page.getByRole('img', { name: 'Baseline and hypothetical assets in PKR' })).toBeVisible();
  await page.getByRole('button', { name: 'Sectors', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Scenario exposure comparison' })).toContainText('PKR 381,600');
  await capture(page, 'scenario-exposure-desktop');
  expect(requests).toEqual([]);
});

test('SCEN-03 accepts a PKR target price and reports unavailable pricing', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/scenarios/asset');
  await page.getByRole('combobox', { name: 'Input unit' }).selectOption('price');
  await page.getByLabel('Target price (PKR)', { exact: true }).fill('420');
  await page.getByRole('button', { name: 'Preview assumptions' }).click();
  await expect(page.getByRole('table', { name: 'Hypothetical assumptions' })).toContainText('PKR 420');
  await capture(page, 'scenario-asset-change-desktop');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByText('PKR 1,014,000', { exact: true })).toBeVisible();
  await page.goto('/scenarios/asset?portfolio=growth');
  await page.getByRole('combobox', { name: 'PSX asset' }).selectOption('SYS');
  await page.getByLabel('Percent change (%)').fill('5');
  await page.getByRole('button', { name: 'Preview assumptions' }).click();
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Partially priced baseline.' }).last()).toBeVisible();
  await expect(page.getByText('Unavailable', { exact: true }).last()).toBeVisible();
  expect(requests).toEqual([]);
});

test('SCEN-05 reopens saved and failed examples and keeps the mobile comparison in view', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/scenarios/results');
  await expect(page.getByRole('heading', { name: 'Sample market decline' })).toBeVisible();
  await capture(page, 'scenario-results-desktop');
  await page.getByRole('button', { name: 'Rerun saved assumptions' }).click();
  await expect(page.getByRole('heading', { name: 'Sample market decline (rerun)', exact: true })).toBeVisible();
  await expect(page.getByText('PKR 950,000', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sample market decline', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Saved scenario' }).selectOption('sample-failed');
  await expect(page.getByRole('alert')).toContainText('interrupted');
  await capture(page, 'scenario-failed-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/scenarios/exposure?portfolio=energy-income&scenario=sample-energy');
  const chart = page.getByRole('img', { name: 'Baseline and hypothetical assets in PKR' });
  await expect(chart).toBeVisible();
  await expect.poll(() => chart.evaluate(item => item.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await capture(page, 'scenario-exposure-mobile');
  await page.goto('/scenarios/results?portfolio=energy-income&scenario=sample-energy');
  await expect(page.getByRole('heading', { name: 'Sample energy stress' })).toBeVisible();
  await capture(page, 'scenario-results-mobile');
  expect(requests).toEqual([]);
});
