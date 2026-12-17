import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Page } from '@playwright/test';

async function interceptSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const unexpected: string[] = [];
  const session: Session = {
    user: role ? {
      id: 'a4d83026-3aec-4e66-b4f2-346767475df0',
      email: 'forecast-preview@example.test',
      displayName: role === 'ADMIN' ? 'Sample Administrator' : 'Sample Investor',
      role, status: 'ACTIVE', timezone: 'Asia/Karachi', hasPassword: true, googleLinked: false,
    } : null,
    csrfToken: null,
    googleConfigured: false,
  };
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'GET' && path === '/api/v1/auth/session') {
      await route.fulfill({ json: { data: session } });
      return;
    }
    unexpected.push(`${request.method()} ${path}`);
    await route.abort();
  });
  return unexpected;
}

async function capture(page: Page, filename: string) {
  if (process.env.IIPA_M9_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm9-forecasting');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, filename), fullPage: true, animations: 'disabled', timeout: 10000 });
}

const assetSelect = (page: Page) => page.getByRole('combobox', { name: 'PSX asset' });
const horizonSelect = (page: Page) => page.getByRole('combobox', { name: 'Sample horizon' });

test.describe('M9 Forecasting desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('requires authentication on all six routes', async ({ page }) => {
    const unexpected = await interceptSession(page, null);
    for (const suffix of ['', '/history', '/generate', '/training', '/evaluation', '/uncertainty']) {
      await page.goto(`/forecasts${suffix}`);
      await expect(page).toHaveURL(/\/login$/);
    }
    expect(unexpected).toEqual([]);
  });

  test('opens the overview from the module directory and updates market context', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open Forecasting preview' }).click();
    await expect(page.getByRole('heading', { name: 'Forecasting Overview', level: 1 })).toBeVisible();
    await expect(page.getByText('Design preview · synthetic data')).toBeVisible();
    await expect(page.getByText('8 of 8 sessions')).toBeVisible();
    await expect(page.getByText('PKR 183', { exact: true })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Forecast runs by sample horizon' }).getByRole('row')).toHaveCount(3);
    await capture(page, 'forecast-overview-desktop.png');
    await assetSelect(page).selectOption('SYS');
    await expect(page.getByText('1 of 8 sessions')).toBeVisible();
    await expect(page.getByText('A completed forecast is unavailable for this asset.')).toBeVisible();
    expect(unexpected).toEqual([]);
  });

  test('FCST-01 filters historical sessions and follows the OGDC market reference', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/forecasts/history');
    const rows = page.getByRole('table', { name: 'Historical closing price observations' }).getByRole('row');
    await expect(rows).toHaveCount(9);
    await page.getByLabel('From date').fill('2026-12-09');
    await expect(rows).toHaveCount(7);
    await page.getByLabel('Through date').fill('2026-12-11');
    await expect(rows).toHaveCount(4);
    await expect(page.getByRole('img', { name: 'Historical synthetic closing prices' })).toBeVisible();
    await capture(page, 'forecast-history-desktop.png');
    await page.getByRole('link', { name: 'Open OGDC sample market history' }).click();
    await expect(page).toHaveURL(/\/modules\/preview$/);
    await expect(page.getByRole('heading', { name: 'Daily closing prices' })).toBeVisible();
    await page.goBack();
    await assetSelect(page).selectOption('PSO');
    await expect(page.getByText('Latest sample closes lag the study snapshot.', { exact: false })).toBeVisible();
    await expect(page.getByText('Incomplete history. Missing closes remain unavailable.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open OGDC sample market history' })).toHaveCount(0);
    await capture(page, 'forecast-history-gap-desktop.png');
    await page.getByLabel('Through date').fill('2026-12-06');
    await expect(page.getByRole('alert')).toContainText('Choose an end date on or after the start date.');
    expect(unexpected).toEqual([]);
  });

  test('FCST-03 simulates complete, failed and insufficient forecast outcomes', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/forecasts/generate');
    await horizonSelect(page).selectOption('2-sessions');
    const trigger = page.getByRole('button', { name: 'Simulate forecast' });
    await trigger.click();
    await expect(page.getByRole('status')).toContainText('Forecast simulation pending');
    const targets = page.getByRole('table', { name: 'Synthetic forecast estimates and bounds' });
    await expect(targets.getByRole('row')).toHaveCount(3);
    await expect(targets.getByText('2026-12-17')).toBeVisible();
    await expect(targets.getByText('2026-12-16')).toHaveCount(0);
    await expect(page.locator('time[datetime="2026-12-16T10:00:00Z"]')).toBeVisible();
    await expect(page.locator('time[datetime="2026-12-16T10:20:00Z"]')).toBeVisible();
    await capture(page, 'forecast-generation-desktop.png');

    await assetSelect(page).selectOption('PSO');
    await expect(page.getByText('Recent sample closes are missing.', { exact: false })).toBeVisible();
    await trigger.click();
    await expect(page.getByText('The simulated run stopped because recent closing prices were unavailable.')).toBeVisible();
    await expect(page.getByText('Failed', { exact: true })).toBeVisible();
    await expect(targets).toHaveCount(0);
    await assetSelect(page).selectOption('SYS');
    await expect(page.getByText('Run the simulation to inspect its synthetic result and recorded input cutoff.')).toBeVisible();
    await trigger.click();
    await expect(page.getByText('Insufficient history', { exact: true })).toBeVisible();
    await capture(page, 'forecast-insufficient-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('FCST-02 prevents investors from viewing training records', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/forecasts/training');
    await expect(page.getByRole('alert')).toContainText('Administrator access is required for forecast training runs.');
    await expect(page.getByRole('navigation', { name: 'Forecasting sections' }).getByRole('link', { name: 'Training', exact: true })).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Forecast training run history' })).toHaveCount(0);
    expect(unexpected).toEqual([]);
  });

  test('FCST-02 lets administrators inspect different simulated runs', async ({ page }) => {
    const unexpected = await interceptSession(page, 'ADMIN');
    await page.goto('/forecasts/training');
    await expect(page.getByRole('table', { name: 'Forecast training run history' }).getByRole('row')).toHaveCount(5);
    await expect(page.getByRole('heading', { name: 'Run parameters' })).toBeVisible();
    await capture(page, 'forecast-training-desktop.png');
    await page.getByRole('combobox', { name: 'Training run' }).selectOption('forecast-train-003');
    await expect(page.getByText('The simulated run stopped during split validation because the sample has gaps.')).toBeVisible();
    await expect(page.getByText('Split validation', { exact: true })).toBeVisible();
    expect(unexpected).toEqual([]);
  });

  test('FCST-04 compares compatible holdouts and labels unrealized targets', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/forecasts/evaluation');
    const compare = page.getByRole('combobox', { name: 'Compare with' });
    await expect(compare.locator('option')).toHaveCount(2);
    await compare.selectOption('ogdc-holdout-v1');
    const values = page.getByRole('table', { name: 'Estimates compared with realized closing prices' });
    await expect(values.getByRole('columnheader', { name: 'forecast-preview-v1 estimate' })).toBeVisible();
    await expect(values.getByRole('columnheader', { name: 'Realized close' })).toBeVisible();
    await expect(page.getByText('Mean absolute error (MAE)')).toBeVisible();
    await capture(page, 'forecast-evaluation-desktop.png');
    await page.getByRole('combobox', { name: 'Evaluation', exact: true }).selectOption('ogdc-two-awaiting');
    await expect(compare).toBeDisabled();
    await expect(values.getByText('Awaiting observation')).toHaveCount(2);
    await expect(page.getByText('Metrics require realized closes for this evaluation window.')).toBeVisible();
    await capture(page, 'forecast-evaluation-awaiting-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('FCST-05 exposes bounds, low confidence and missing calibration', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/forecasts/uncertainty?horizon=2-sessions');
    await expect(page.getByRole('img', { name: 'Historical closes and synthetic forecasts with uncertainty bounds' })).toBeVisible();
    const table = page.getByRole('table', { name: 'Synthetic forecast estimates and bounds' });
    await expect(table.getByRole('columnheader', { name: 'Lower bound' })).toBeVisible();
    await expect(table.getByRole('columnheader', { name: 'Upper bound' })).toBeVisible();
    await expect(page.getByText('Low confidence', { exact: true })).toBeVisible();
    await expect(page.getByText('Forecasts are uncertain estimates.', { exact: false })).toBeVisible();
    await capture(page, 'forecast-uncertainty-desktop.png');
    await assetSelect(page).selectOption('PSO');
    await expect(page.getByText('No completed sample forecast is available to report uncertainty.')).toBeVisible();
    await horizonSelect(page).selectOption('1-session');
    await expect(page.getByText('Calibration unavailable.', { exact: true })).toBeVisible();
    await expect(table.getByText('Unavailable', { exact: true })).toHaveCount(2);
    await capture(page, 'forecast-calibration-missing-desktop.png');
    expect(unexpected).toEqual([]);
  });
});

test('forecast charts, tables and section controls stay within the mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const unexpected = await interceptSession(page, 'INVESTOR');
  await page.goto('/forecasts?horizon=2-sessions');
  const sections = page.getByRole('navigation', { name: 'Forecasting sections' });
  for (const tab of ['Overview', 'History', 'Generate', 'Evaluation', 'Uncertainty']) {
    const link = sections.getByRole('link', { name: tab, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  const chart = page.getByRole('img', { name: /forecasts with uncertainty bounds/ });
  await expect(chart).toBeVisible();
  await expect.poll(() => chart.evaluate(element => element.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  const tableRegion = page.getByRole('region', { name: 'Synthetic forecast estimates and bounds' });
  await expect.poll(() => tableRegion.evaluate(element => element.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  await capture(page, 'forecast-uncertainty-mobile.png');
  expect(unexpected).toEqual([]);
});
