import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Page } from '@playwright/test';

const previewLabel = 'Design preview · synthetic data';
const energyArticle = 'Energy import-cost scenarios in a sample sector briefing';

async function openFixtureSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const requests: string[] = [];
  const session: Session = {
    user: role === null ? null : {
      id: 'e8012335-f168-424f-bf0f-3d50ac8ce85c',
      email: 'intelligence-preview@example.test',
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
    const path = new URL(request.url()).pathname;
    if (request.method() === 'GET' && path === '/api/v1/auth/session') {
      await route.fulfill({ json: { data: session } });
      return;
    }
    requests.push(`${request.method()} ${path}`);
    await route.abort();
  });
  return requests;
}

async function screenshot(page: Page, name: string) {
  if (process.env.IIPA_M4_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm4-intelligence');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, name), animations: 'disabled', fullPage: true, timeout: 10000 });
}

function sections(page: Page) {
  return page.getByRole('navigation', { name: 'Intelligence sections' });
}

test.describe('M4 Intelligence on desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('protects the Intelligence preview for unauthenticated visitors', async ({ page }) => {
    const requests = await openFixtureSession(page, null);
    await page.goto('/intelligence/sentiment');
    await expect(page).toHaveURL(/\/login$/);
    expect(requests).toEqual([]);
  });

  test('investor explores Intelligence, filters sentiment and opens its shared M5 article', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open Intelligence preview', exact: true }).click();
    await expect(page).toHaveURL(/\/intelligence$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Intelligence' })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await expect(sections(page).getByRole('link', { name: 'Model training', exact: true })).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Recent intelligence signals' })).toBeVisible();
    await screenshot(page, 'intelligence-overview-desktop.png');

    await sections(page).getByRole('link', { name: 'Sentiment', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Sentiment analysis' })).toBeVisible();
    const assets = page.getByRole('combobox', { name: 'Asset', exact: true });
    await expect(assets).toBeVisible();
    await assets.selectOption({ label: 'PSO' });
    const from = page.getByLabel('From date', { exact: true });
    const to = page.getByLabel('To date', { exact: true });
    await from.fill('2026-12-20');
    const energy = page.getByRole('button', { name: 'Inspect Energy briefing sentiment', exact: true });
    await expect(energy).toHaveCount(0);
    await expect(page.getByText('No signals match these filters.', { exact: true })).toBeVisible();
    await from.fill('2026-12-11');
    await to.fill('2026-12-11');
    await expect(energy).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inspect Banking note sentiment', exact: true })).toHaveCount(0);
    await energy.click();
    await expect(page.getByRole('heading', { name: 'Signal detail' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Article evidence' })).toBeVisible();
    const evidence = page.getByRole('link', { name: energyArticle, exact: true });
    await expect(evidence).toHaveAttribute('href', /\/news\/energy-import-cost-scenarios/);
    await screenshot(page, 'intelligence-sentiment-desktop.png');
    await evidence.click();
    await expect(page).toHaveURL(/\/news\/energy-import-cost-scenarios/);
    await expect(page.getByRole('heading', { level: 1, name: energyArticle })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Sentiment analysis' })).toBeVisible();
    await expect(assets).toHaveValue('PSO');
    await expect(energy).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await page.getByRole('button', { name: 'Inspect Technology dispatch sentiment', exact: true }).click();
    const details = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Signal detail' }) });
    await expect(details.getByText('Low confidence', { exact: true })).toBeVisible();

    await page.goto('/intelligence/runs');
    await expect(page.getByRole('heading', { name: 'Operator access required' })).toBeVisible();
    await page.goto('/intelligence/evaluation');
    await expect(page.getByRole('heading', { name: 'Operator access required' })).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('shows market and news anomalies and the PSX activity trend view', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/intelligence');
    await sections(page).getByRole('link', { name: 'Anomalies', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Anomaly detection' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inspect Unusual HBL news activity', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Inspect Unusual PSO volume', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Signal detail' })).toBeVisible();
    await expect(page.getByText('Observed value', { exact: true })).toBeVisible();
    await expect(page.getByText('Baseline', { exact: true })).toBeVisible();
    await screenshot(page, 'intelligence-anomalies-desktop.png');
    await page.getByRole('button', { name: 'Inspect Unusual HBL news activity', exact: true }).click();
    await expect(page.getByText('Baseline window (PKT)', { exact: true })).toBeVisible();
    await expect(page.getByText('The cited article is one of the fictional items observed on 12 December.')).toBeVisible();
    await page.getByRole('button', { name: 'Inspect SYS activity check failed', exact: true }).click();
    await expect(page.getByText('This preview simulates a failed observation check.', { exact: true })).toBeVisible();

    await sections(page).getByRole('link', { name: 'Activity trends', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Activity trends' })).toBeVisible();
    await page.getByRole('button', { name: 'Inspect PSO trading volume trend', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Signal detail' })).toBeVisible();
    await expect(page.getByRole('img', { name: /over the analysis window/ })).toBeVisible();
    await screenshot(page, 'intelligence-trends-desktop.png');
    await page.getByText('View activity data table', { exact: true }).click();
    await expect(page.getByRole('table', { name: 'Historical activity observations' })).toBeVisible();
    await page.getByRole('button', { name: 'Inspect OGDC news coverage gap', exact: true }).click();
    await expect(page.getByText('There are no observations for this window.', { exact: true })).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('administrator views training runs and compares compatible evaluations', async ({ page }) => {
    const requests = await openFixtureSession(page, 'ADMIN');
    await page.goto('/intelligence');
    await sections(page).getByRole('link', { name: 'Model training', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Model training runs' })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    const runs = page.getByRole('combobox', { name: 'Training run', exact: true });
    await expect(runs).toBeVisible();
    await runs.selectOption('trend-v2');
    const runDetails = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Run details' }) });
    await expect(runDetails.getByText('Running', { exact: true })).toBeVisible();
    await runs.selectOption('sentiment-v3');
    await expect(runDetails.getByText('Failed', { exact: true })).toBeVisible();
    await runs.selectOption('sentiment-v2');
    await expect(runDetails.getByText('Completed', { exact: true })).toBeVisible();
    await screenshot(page, 'intelligence-training-desktop.png');

    await sections(page).getByRole('link', { name: 'Model evaluation', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Model evaluation' })).toBeVisible();
    const evaluation = page.getByRole('combobox', { name: 'Evaluation', exact: true });
    await expect(evaluation).toBeVisible();
    await evaluation.selectOption('sentiment-v2-holdout');
    const comparison = page.getByRole('combobox', { name: 'Compare with', exact: true });
    await expect(comparison).toBeEnabled();
    await comparison.selectOption('sentiment-v1-holdout');
    await expect(page.getByRole('heading', { name: 'Evaluation metrics' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Evaluation period' })).toBeVisible();
    const metrics = page.getByRole('table', { name: 'Model evaluation metrics' });
    await expect(metrics.getByRole('cell', { name: 'Macro-F1' })).toBeVisible();
    await expect(metrics.getByRole('columnheader', { name: /Comparison.*sentiment-v1/ })).toBeVisible();
    await screenshot(page, 'intelligence-evaluation-desktop.png');
    await evaluation.selectOption('anomaly-v1-holdout');
    await expect(comparison).toBeDisabled();
    await expect(metrics.getByRole('cell', { name: 'Incident recall' })).toBeVisible();
    expect(requests).toEqual([]);
  });
});

test.describe('M4 Intelligence on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('sentiment fits a mobile viewport and its evidence remains reachable', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/intelligence/sentiment');
    await expect(page.getByRole('heading', { level: 1, name: 'Sentiment analysis' })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Inspect Energy briefing sentiment', exact: true }).click();
    await expect(page.getByRole('link', { name: energyArticle, exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await screenshot(page, 'intelligence-sentiment-mobile.png');
    expect(requests).toEqual([]);
  });
});
