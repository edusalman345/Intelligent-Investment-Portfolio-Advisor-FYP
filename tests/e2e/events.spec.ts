import { expect, test, type Page } from '@playwright/test';
import { loginModuleUser } from './module-user';

const dividend = 'Dividend - PSO announces a dividend and reports rising profit';
const results = 'Results - PSO announces a dividend and reports rising profit';
const supply = 'Supply - PSO approves supply agreement';

function panel(page: Page, heading: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: heading, exact: true }) });
}

test('M6 requires a session for overview, feed and detail', async ({ page }) => {
  for (const path of ['/events', '/events/feed', '/events/pso-supply-supply']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});

test('EVENT-01 to EVENT-05 navigate persisted events, filter classifications, inspect evidence and follow links', async ({ page }) => {
  await loginModuleUser(page, 'INVESTOR');
  await page.goto('/modules');
  await page.getByRole('link', { name: 'Open Event Detection', exact: true }).click();
  await expect(page.getByText('Synthetic data', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Classification breakdown' })).toBeVisible();
  await page.getByRole('link', { name: 'Events feed', exact: true }).click();
  await expect(page.getByRole('link', { name: dividend, exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: results, exact: true })).toBeVisible();
  await expect(page.getByText(/Sample research note/)).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Event type' }).selectOption('Sector development');
  await expect(page.getByRole('link', { name: dividend, exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Company' }).selectOption('issuer-PSO');
  await page.getByRole('combobox', { name: 'Asset', exact: true }).selectOption('HBL');
  await expect(page.getByText('No events match these filters.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Asset', exact: true }).selectOption('PSO');
  await page.getByRole('combobox', { name: 'Significance' }).selectOption('Moderate');
  await page.getByLabel('From date').fill('2026-12-20');
  await page.getByLabel('To date').fill('2026-12-14');
  await expect(page.getByText(/Choose a From date/)).toBeVisible();
  await page.getByLabel('From date').fill('2026-12-14');
  await expect(page.getByRole('link', { name: supply, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('searchbox', { name: 'Search events' }).fill('supply');
  await page.getByRole('link', { name: supply, exact: true }).click();
  await expect(panel(page, 'Classification').getByText('Sector development', { exact: true })).toBeVisible();
  await expect(panel(page, 'Classification').getByText('Company development', { exact: true })).toBeVisible();
  await expect(panel(page, 'Supporting evidence').getByText('supply agreement', { exact: true })).toBeVisible();
  await expect(panel(page, 'Identified entities').getByText('Pakistan State Oil Company Limited').first()).toBeVisible();
  const assessment = panel(page, 'Event significance');
  await expect(assessment.getByText('40%', { exact: true })).toBeVisible();
  await expect(assessment.getByText('Evidence unavailable').first()).toBeVisible();
  for (const label of ['Source quality', 'Corroboration', 'Event category', 'Magnitude', 'Available evidence']) {
    await expect(assessment.getByText(label, { exact: true })).toBeVisible();
  }
  const timeline = panel(page, 'Related events timeline');
  await timeline.getByRole('link', { name: dividend, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: dividend })).toBeFocused();
  await expect(timeline.getByText('Same development')).toBeVisible();
  await timeline.getByRole('link', { name: supply, exact: true }).click();
  await panel(page, 'Supporting evidence').getByRole('link', { name: 'PSO approves supply agreement' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'PSO approves supply agreement' })).toBeVisible();
});

test('M6 administrator sees macro entities, missing records and narrow layout', async ({ page }) => {
  await loginModuleUser(page, 'ADMIN');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/events/sbp-rate-policy-rate');
  await expect(panel(page, 'Identified entities').getByText('State Bank of Pakistan')).toBeVisible();
  await expect(panel(page, 'Event significance').getByText('High', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto('/events/missing');
  await expect(page.getByRole('heading', { name: 'Event unavailable' })).toBeVisible();
});

test('M6 shows failed loading and retries without a fixture fallback', async ({ page }) => {
  await loginModuleUser(page, 'INVESTOR');
  await page.route('**/api/v1/events', route => route.abort());
  await page.goto('/events');
  await expect(page.getByText('Events could not be loaded.')).toBeVisible();
  await page.unroute('**/api/v1/events');
  await page.getByRole('button', { name: /retry|try again/i }).click();
  await expect(page.getByRole('heading', { name: 'Recent events' })).toBeVisible();
});
