import { expect, test } from '@playwright/test';
import { loginModuleUser } from './module-user';

test('opt-in Pakistan project feed, event evidence and independent model report', async ({page}) => {
  test.skip(process.env.IIPA_NEWS_MODE !== 'world-bank-pk', 'Requires public World Bank API');
  await loginModuleUser(page, 'ADMIN');
  await page.goto('/news');
  await expect(page.getByText('World Bank archive', {exact:true})).toBeVisible();
  const stories = page.locator('a[href^="/news/wb-"]');
  await expect(stories.first()).toBeVisible();
  await stories.first().click();
  await expect(page.getByRole('link', {name:'World Bank project'})).toBeVisible();
  await page.goto('/events/feed');
  const events = page.getByRole('link', {name:/^Project approval - /});
  await expect(events.first()).toBeVisible();
  await events.first().click();
  await expect(page.getByText('World Bank archive', {exact:true})).toBeVisible();
  await expect(page.getByText('Development finance', {exact:true}).first()).toBeVisible();
  await page.goto('/intelligence/runs');
  await expect(page.getByText('Financial sentiment benchmark')).toBeVisible();
  await expect(page.getByRole('button', {name:'Train synthetic models'})).toHaveCount(0);
  await page.goto('/intelligence/evaluation');
  await expect(page.getByText(/Test accuracy 84\.11%/)).toBeVisible();
});
