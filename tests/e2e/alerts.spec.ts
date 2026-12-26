import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const energyTitle = 'Energy briefing relevant to Sample Energy & Income';
const psoTitle = 'PSO volume above the sample baseline';
const conflictTitle = 'Energy follow-up has conflicting evidence';
const insufficientTitle = 'Technology dispatch needs more evidence';
const staleTitle = 'Cement freight assumptions for Sample Growth';
const archivedTitle = 'Archived banking planning alert';
const assistantPrompt = 'Why is the energy alert high priority?';

async function mockSession(page: Page, authenticated = true) {
  let viewerId = 'alerts-viewer';
  const unexpected: string[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/auth/session' && route.request().method() === 'GET') {
      await route.fulfill({ json: { data: { user: authenticated ? {
        id: viewerId, email: 'preview@example.test', displayName: 'Sample Investor', role: 'INVESTOR',
        status: 'ACTIVE', timezone: 'Asia/Karachi', hasPassword: true, googleLinked: false,
      } : null, csrfToken: null, googleConfigured: false } } });
      return;
    }
    unexpected.push(path);
    await route.abort();
  });
  return { unexpected, changeViewer(id: string) { viewerId = id; } };
}

async function capture(page: Page, name: string) {
  if (process.env.IIPA_M12_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm12-alerts');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, name + '.png'), fullPage: true, animations: 'disabled' });
}

async function mobile(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}

function sections(page: Page) {
  return page.getByRole('navigation', { name: 'Alerts Assistant sections' });
}

function alertLink(page: Page, title: string) {
  return page.getByRole('link', { name: title, exact: true });
}

function filter(page: Page, name: string) {
  return page.getByRole('combobox', { name, exact: true });
}

test.use({ viewport: { width: 1440, height: 1000 } });

test('Alerts Assistant protects its inbox, priority, detail, assistant and history routes', async ({ page }) => {
  const { unexpected } = await mockSession(page, false);
  for (const path of ['/alerts', '/alerts/priorities', '/alerts/detail/energy-exposure', '/alerts/assistant', '/alerts/history']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  expect(unexpected).toEqual([]);
});

test('ALERT-01 opens the personalized inbox and combines alert filters', async ({ page }) => {
  const { unexpected } = await mockSession(page);
  await page.goto('/modules');
  await page.getByRole('link', { name: 'Open Alerts Assistant preview' }).click();
  await expect(page.getByRole('heading', { name: 'Alerts Inbox' })).toBeVisible();
  await expect(alertLink(page, energyTitle)).toBeVisible();
  await expect(alertLink(page, psoTitle)).toBeVisible();
  await expect(alertLink(page, conflictTitle)).toBeVisible();
  await expect(alertLink(page, archivedTitle)).toHaveCount(0);
  await capture(page, 'alerts-inbox-desktop');
  await mobile(page);
  await capture(page, 'alerts-inbox-mobile');

  await filter(page, 'Priority').selectOption({ label: 'High' });
  await expect(alertLink(page, conflictTitle)).toHaveCount(0);
  await filter(page, 'Category').selectOption({ label: 'Portfolio exposure' });
  await expect(alertLink(page, psoTitle)).toHaveCount(0);
  await filter(page, 'Portfolio').selectOption({ label: 'Sample Energy & Income' });
  await expect(alertLink(page, energyTitle)).toBeVisible();
  await expect(alertLink(page, psoTitle)).toHaveCount(0);
  await filter(page, 'Status').selectOption({ label: 'Read' });
  await expect(page.getByText('No alerts match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(alertLink(page, energyTitle)).toBeVisible();
  expect(unexpected).toEqual([]);
});

test('ALERT-02 preserves high-priority ties and shows unavailable assessments separately', async ({ page }) => {
  const { unexpected } = await mockSession(page);
  await page.goto('/alerts/priorities');
  await expect(page.getByRole('heading', { name: 'Alert Prioritization' })).toBeVisible();
  const energy = alertLink(page, energyTitle);
  const pso = alertLink(page, psoTitle);
  const conflict = alertLink(page, conflictTitle);
  await expect(energy).toBeVisible();
  await expect(pso).toBeVisible();
  await expect(conflict).toBeVisible();
  const ordered = page.getByRole('list', { name: 'Priority order' }).locator(':scope > li');
  await expect(ordered.filter({ has: energy })).toContainText('High priority');
  await expect(ordered.filter({ has: pso })).toContainText('High priority');
  await expect(ordered.filter({ has: conflict })).toContainText('Priority unavailable');
  await expect(ordered.first()).toContainText(/event significance/i);
  await expect(ordered.first()).toContainText(/portfolio relevance/i);
  await expect(ordered.nth(0)).toContainText(energyTitle);
  await expect(ordered.nth(1)).toContainText(psoTitle);
  await expect(ordered.nth(2)).toContainText(staleTitle);
  await expect(ordered.nth(3)).toContainText(conflictTitle);
  await capture(page, 'alerts-priorities-desktop');
  expect(unexpected).toEqual([]);
});

test('ALERT-03 traces an explanation to canonical M5, M6 and M7 evidence', async ({ page }) => {
  const { unexpected } = await mockSession(page);
  await page.goto('/alerts/detail/energy-exposure');
  await expect(page.getByRole('heading', { name: 'Alert Detail' })).toBeVisible();
  await expect(page.getByRole('heading', { name: energyTitle })).toBeVisible();
  await expect(page.locator('a[href="/news/energy-import-cost-scenarios"]').first()).toBeVisible();
  const eventLink = page.locator('a[href="/events/energy-briefing"]').first();
  await expect(eventLink).toBeVisible();
  await expect(page.locator('a[href*="/relevance/"][href*="event=energy-briefing"]').first()).toBeVisible();
  await capture(page, 'alerts-detail-desktop');
  await eventLink.click();
  await expect(page).toHaveURL(/\/events\/energy-briefing$/);
  await expect(page.getByRole('heading', { name: 'Sample energy import-cost briefing' })).toBeVisible();
  expect(unexpected).toEqual([]);
});

test('ALERT-03 exposes conflicting and missing evidence and links the exact M11 monitor', async ({ page }) => {
  const { unexpected } = await mockSession(page);
  await page.goto('/alerts/detail/energy-monitor-review');
  await expect(page.getByRole('heading', { name: conflictTitle })).toBeVisible();
  await expect(page.getByText('Conflicting evidence', { exact: true }).and(page.locator('.badge'))).toBeVisible();
  const monitor = page.locator('a[href="/monitoring/timeline?item=sample-energy-follow-up"]').first();
  await expect(monitor).toBeVisible();
  await capture(page, 'alerts-conflict-desktop');
  await monitor.click();
  await expect(page).toHaveURL(/\/monitoring\/timeline\?item=sample-energy-follow-up$/);
  await expect(page.getByRole('heading', { name: 'Sample energy briefing follow-up' })).toBeVisible();
  await page.goto('/alerts/detail/technology-dispatch-review');
  await expect(page.getByRole('heading', { name: insufficientTitle })).toBeVisible();
  await expect(page.getByText('Insufficient evidence', { exact: true }).and(page.locator('.badge'))).toBeVisible();
  await capture(page, 'alerts-insufficient-desktop');
  await page.goto('/alerts/detail/cement-freight-review');
  await expect(page.getByRole('heading', { name: staleTitle })).toBeVisible();
  await expect(page.getByText('Stale evidence', { exact: true }).and(page.locator('.badge'))).toBeVisible();
  await page.goto('/alerts/detail/unavailable-id');
  await expect(page.getByText('This alert is unavailable for your preview session.')).toBeVisible();
  expect(unexpected).toEqual([]);
});

test('ALERT-04 sends a sample question, shows sources and selects a conversation', async ({ page }) => {
  const { unexpected } = await mockSession(page);
  await page.goto('/alerts/assistant');
  await expect(page.getByRole('heading', { name: 'Natural-Language Assistant' })).toBeVisible();
  await expect(page.getByText('Simulation · Replies use scripted sample evidence.')).toBeVisible();
  const conversation = filter(page, 'Conversation');
  const original = await conversation.inputValue();
  await page.getByRole('button', { name: 'New conversation' }).click();
  const question = page.getByRole('textbox', { name: 'Your question' });
  await page.getByRole('button', { name: assistantPrompt, exact: true }).click();
  await expect(question).toHaveValue(assistantPrompt);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('a[href="/events/energy-briefing"]').first()).toBeVisible();
  await capture(page, 'alerts-assistant-desktop');
  await mobile(page);
  await capture(page, 'alerts-assistant-mobile');

  await question.fill('Write me a limerick about cheese');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('log').getByText('Unsupported question', { exact: true })).toBeVisible();
  await question.fill('Did the energy follow-up confirm a new event?');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('log').getByText('Insufficient evidence', { exact: true })).toBeVisible();
  await expect(page.locator('a[href="/events/energy-wire-review"]').first()).toBeVisible();
  await sections(page).getByRole('link', { name: 'Inbox' }).click();
  await sections(page).getByRole('link', { name: 'Assistant' }).click();
  await expect(page.getByRole('log').getByText('Insufficient evidence', { exact: true })).toBeVisible();
  await conversation.selectOption(original);
  await expect(page.getByText('Write me a limerick about cheese', { exact: true })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test('ALERT-05 marks an alert read, dismisses it and resets local state for a new viewer', async ({ page }) => {
  const session = await mockSession(page);
  await page.clock.setFixedTime(new Date('2026-12-17T10:00:00.000Z'));
  await page.goto('/alerts/detail/energy-exposure');
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(page.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss alert' }).click();
  await sections(page).getByRole('link', { name: 'Inbox' }).click();
  await expect(alertLink(page, psoTitle)).toBeVisible();
  await expect(alertLink(page, energyTitle)).toHaveCount(0);
  await sections(page).getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'Alert History' })).toBeVisible();
  await expect(alertLink(page, archivedTitle)).toBeVisible();
  await expect(alertLink(page, energyTitle)).toBeVisible();
  await filter(page, 'Status').selectOption({ label: 'Dismissed' });
  await expect(alertLink(page, energyTitle)).toBeVisible();
  await capture(page, 'alerts-history-desktop');
  await alertLink(page, archivedTitle).click();
  await expect(page.getByRole('heading', { name: archivedTitle })).toBeVisible();
  await expect(page.getByText(/archived sample portfolio|portfolio.*archived/i).first()).toBeVisible();
  await expect(page.locator('a[href^="/portfolios/"]')).toHaveCount(0);

  session.changeViewer('other-alerts-viewer');
  await page.goto('/alerts/detail/energy-exposure');
  await expect(page.getByRole('button', { name: 'Mark as read' })).toBeVisible();
  expect(session.unexpected).toEqual([]);
});
