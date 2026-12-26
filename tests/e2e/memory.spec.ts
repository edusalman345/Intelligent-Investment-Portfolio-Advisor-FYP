import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

async function session(page: Page, authenticated = true) {
  const unexpected: string[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/auth/session' && route.request().method() === 'GET') {
      await route.fulfill({ json: { data: { user: authenticated ? {
        id: 'memory-viewer', email: 'preview@example.test', displayName: 'Sample Investor', role: 'INVESTOR',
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
  if (process.env.IIPA_M11_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm11-memory');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, name + '.png'), fullPage: true, animations: 'disabled' });
}

function sections(page: Page) {
  return page.getByRole('navigation', { name: 'Event Memory sections' });
}

test.use({ viewport: { width: 1440, height: 1000 } });

test('Event Memory requires authentication', async ({ page }) => {
  const requests = await session(page, false);
  await page.goto('/monitoring/timeline');
  await expect(page).toHaveURL(/\/login$/);
  expect(requests).toEqual([]);
});

test('MEM-01 saves and removes a future event in the current preview', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/modules');
  await page.getByRole('link', { name: 'Open Event Memory preview' }).click();
  await expect(page.getByRole('heading', { name: 'Saved Events', exact: true })).toBeVisible();
  await expect(page.getByText('Sample energy briefing follow-up', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Sample policy statement', { exact: true }).first()).toBeVisible();
  await capture(page, 'memory-saved-desktop');

  const event = 'Sample investor research date';
  await page.getByLabel('Event name').fill(event);
  await page.getByLabel('Target date').fill('2099-06-12');
  await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('Research preparation');
  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.getByRole('heading', { name: event, exact: true })).toBeVisible();
  await sections(page).getByRole('link', { name: 'Timeline' }).click();
  await page.getByLabel('Timeline scope').selectOption({ label: event });
  await expect(page.getByLabel('Timeline scope').locator('option:checked')).toHaveText(event);
  await sections(page).getByRole('link', { name: 'Saved events' }).click();
  await expect(page.getByRole('heading', { name: event, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove ' + event }).click();
  await expect(page.getByRole('heading', { name: event, exact: true })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('MEM-02 follows and unfollows a company and shows evidence for the sample issuer', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/monitoring/companies');
  await expect(page.getByRole('heading', { name: 'Company Monitoring' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sample PSO volume observation' })).toBeVisible();
  await capture(page, 'memory-companies-desktop');
  const companies = page.getByLabel('Company to monitor');
  await companies.selectOption('OGDC');
  await page.getByRole('button', { name: 'Follow company', exact: true }).click();
  const unfollow = page.getByRole('button', { name: 'Unfollow Oil & Gas Development Company Limited' });
  await expect(unfollow).toBeVisible();
  await unfollow.click();
  await expect(unfollow).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('MEM-03 accepts a user-defined keyword and shows available matches', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/monitoring/topics');
  await expect(page.getByRole('heading', { name: 'Topic Monitoring' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sample energy import-cost briefing' })).toBeVisible();
  await capture(page, 'memory-topics-desktop');
  await page.getByLabel('Topic keyword').fill('fixture no match');
  await page.getByRole('button', { name: 'Follow topic', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'fixture no match' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Energy import costs' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'fixture no match' })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('MEM-04 filters the timeline and opens the exact M6 event', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/monitoring/timeline');
  await expect(page.getByRole('heading', { name: 'Event Timeline' })).toBeVisible();
  const scope = page.getByLabel('Timeline scope');
  await scope.selectOption({ label: 'PSO · Pakistan State Oil Company Limited' });
  const briefing = page.getByRole('heading', { name: 'Sample energy import-cost briefing', exact: true });
  const volume = page.getByRole('heading', { name: 'Sample PSO volume observation', exact: true });
  await expect(briefing).toBeVisible();
  await expect(volume).toBeVisible();
  const briefingPosition = await briefing.evaluate(element => element.getBoundingClientRect().top);
  const volumePosition = await volume.evaluate(element => element.getBoundingClientRect().top);
  expect(briefingPosition).toBeLessThan(volumePosition);
  await capture(page, 'memory-timeline-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await capture(page, 'memory-timeline-mobile');
  const evidence = page.getByRole('link', { name: 'Open M6 event', exact: true }).first();
  await expect(evidence).toHaveAttribute('href', /\/events\/.*energy-briefing/);
  await evidence.click();
  await expect(page).toHaveURL(/\/events\/.*energy-briefing/);
  await expect(page.getByRole('heading', { name: 'Sample energy import-cost briefing' })).toBeVisible();
  expect(requests).toEqual([]);
});

test('MEM-05 shows attributable emerging themes and fits mobile width', async ({ page }) => {
  const requests = await session(page);
  await page.goto('/monitoring/themes');
  await expect(page.getByRole('heading', { name: 'Emerging Themes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Energy import costs and PSO activity' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open M6 event', exact: true }).first()).toBeVisible();
  await capture(page, 'memory-themes-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await capture(page, 'memory-themes-mobile');
  expect(requests).toEqual([]);
});
