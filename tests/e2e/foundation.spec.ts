import { expect, test } from '@playwright/test';

test('module directory and PSX fixture preview reuse the protected workspace without calling feature APIs', async ({ page }) => {
  await page.goto('/modules');
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/register');
  await page.getByLabel('Your name').fill('Foundation Investor');
  await page.getByLabel('Email address').fill('foundation-browser@example.test');
  await page.getByLabel(/^Password/).fill('Foundation browser passphrase');
  await page.getByRole('button', { name: 'Create account' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav).toBeVisible();
  // Account registration opens the dashboard, which performs its own API reads.
  await expect(page.getByRole('heading', { name: 'Market explorer' })).toBeVisible();

  const apiRequests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/v1/')) apiRequests.push(path);
  });
  await nav.getByRole('link', { name: 'Modules', exact: true }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toHaveCount(12);
  await expect(page.getByRole('heading', { name: 'Intelligent Alerts Assistant' })).toBeVisible();
  await page.getByRole('link', { name: 'Open design preview' }).click();
  await expect(page.getByText('Design preview · synthetic data')).toBeVisible();
  await expect(page.getByText('PSX · PKR · Asia/Karachi')).toBeVisible();
  await page.getByText('View data table', { exact: true }).click();
  await expect(page.getByRole('table', { name: 'Daily closing prices (PKR)' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(apiRequests).toEqual([]);
});
