import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Locator, type Page } from '@playwright/test';

const previewLabel = 'Design preview \u00b7 synthetic data';
const energyTitle = 'Sample energy import-cost briefing';
const volumeTitle = 'Sample PSO volume observation';
const bankingTitle = 'Sample bank deposit planning note';
const technologyTitle = 'Sample technology dispatch';
const freightTitle = 'Sample cement freight comparison';
const energyArticle = 'Energy import-cost scenarios in a sample sector briefing';
const duplicateArticle = 'Sample energy briefing revisits import-cost scenarios';

async function openFixtureSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const requests: string[] = [];
  const session: Session = {
    user: role === null ? null : {
      id: 'e8012335-f168-424f-bf0f-3d50ac8ce85c',
      email: 'events-preview@example.test',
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
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'GET' && path === '/api/v1/auth/session') {
      await route.fulfill({ json: { data: session } });
      return;
    }
    requests.push(request.method() + ' ' + path);
    await route.abort();
  });
  return requests;
}

async function screenshot(page: Page, name: string, panel?: Locator) {
  if (process.env.IIPA_M6_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm6-events');
  await mkdir(dir, { recursive: true });
  const path = resolve(dir, name);
  if (panel) {
    await panel.screenshot({ path, animations: 'disabled', timeout: 10000 });
  } else {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path, animations: 'disabled', fullPage: true, timeout: 10000 });
  }
}

function eventPanel(page: Page, heading: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: heading, exact: true }) });
}

test.describe('M6 Event Detection on desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('requires a signed-in session for event overview, feed and detail', async ({ page }) => {
    const requests = await openFixtureSession(page, null);
    for (const path of ['/events', '/events/feed', '/events/energy-briefing']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
    expect(requests).toEqual([]);
  });

  test('investor navigates from Modules and combines feed filters', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open Event Detection preview', exact: true }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole('heading', { name: 'Event Detection', level: 1 })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Classification breakdown' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recent events' })).toBeVisible();
    await expect(page.getByRole('link', { name: energyTitle, exact: true })).toBeVisible();
    await screenshot(page, 'events-overview-desktop.png');

    await page.getByRole('link', { name: 'Events feed', exact: true }).click();
    await expect(page).toHaveURL(/\/events\/feed$/);
    await expect(page.getByRole('heading', { name: 'Detected events', level: 1 })).toBeVisible();
    const energy = page.getByRole('link', { name: energyTitle, exact: true });
    const banking = page.getByRole('link', { name: bankingTitle, exact: true });
    const freight = page.getByRole('link', { name: freightTitle, exact: true });
    await expect(energy).toBeVisible();
    await expect(banking).toBeVisible();
    await screenshot(page, 'events-feed-desktop.png');

    await page.getByRole('combobox', { name: 'Event type', exact: true }).selectOption({ label: 'Sector development' });
    await expect(banking).toHaveCount(0);
    await expect(freight).toBeVisible();
    await expect(energy).toBeVisible();
    const company = page.getByRole('combobox', { name: 'Company', exact: true });
    const psoOption = company.getByRole('option', { name: /Pakistan State Oil Company Limited/ });
    await expect(psoOption).toHaveCount(1);
    await company.selectOption((await psoOption.getAttribute('value'))!);
    await expect(freight).toHaveCount(0);
    const asset = page.getByRole('combobox', { name: 'Asset', exact: true });
    const psoAsset = asset.getByRole('option', { name: /\bPSO\b/ });
    await expect(psoAsset).toHaveCount(1);
    const hblAsset = asset.getByRole('option', { name: /\bHBL\b/ });
    await asset.selectOption((await hblAsset.getAttribute('value'))!);
    await expect(energy).toHaveCount(0);
    await asset.selectOption((await psoAsset.getAttribute('value'))!);
    await expect(energy).toBeVisible();

    const significance = page.getByRole('combobox', { name: 'Significance', exact: true });
    await significance.selectOption({ label: 'Unassessed' });
    await expect(energy).toHaveCount(0);
    await significance.selectOption({ label: 'Moderate' });
    const from = page.getByLabel('From date', { exact: true });
    const to = page.getByLabel('To date', { exact: true });
    await from.fill('2026-12-20');
    await expect(energy).toHaveCount(0);
    await to.fill('2026-12-11');
    await expect(page.getByText('Choose a From date on or before the To date.', { exact: true })).toBeVisible();
    await from.fill('2026-12-11');
    await expect(energy).toBeVisible();

    const search = page.getByRole('searchbox', { name: 'Search events', exact: true });
    await search.fill('nothing in the sample');
    await expect(energy).toHaveCount(0);
    await expect(page.getByText('No events match these filters.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(from).toHaveValue('');
    await expect(to).toHaveValue('');
    await expect(banking).toBeVisible();
    await search.fill('import-cost');
    await expect(energy).toBeVisible();
    await expect(banking).toHaveCount(0);
    await energy.focus();
    await energy.press('Enter');
    await expect(page.getByRole('heading', { name: energyTitle, level: 1 })).toBeVisible();
    await page.goto('/events/feed?type=unknown&asset=unknown&from=2026-02-30');
    await expect(page.getByRole('link', { name: energyTitle, exact: true })).toBeVisible();
    await expect(page.getByLabel('From date', { exact: true })).toHaveValue('');
    expect(requests).toEqual([]);
  });

  test('opens canonical news, an exact intelligence signal, and a related event in both directions', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/events/energy-briefing');
    await expect(page.getByRole('heading', { name: energyTitle, level: 1 })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await expect(eventPanel(page, 'Classification').getByText('Sector development', { exact: true })).toBeVisible();

    const evidence = eventPanel(page, 'Supporting evidence');
    await expect(evidence).toBeVisible();
    const articleLink = evidence.getByRole('link', { name: energyArticle, exact: true });
    const duplicateLink = evidence.getByRole('link', { name: duplicateArticle, exact: true });
    await expect(articleLink).toHaveAttribute('href', '/news/energy-import-cost-scenarios');
    await expect(duplicateLink).toHaveAttribute('href', '/news/energy-import-cost-scenarios');
    const signal = evidence.getByRole('link', { name: 'Energy briefing sentiment', exact: true });
    await expect(signal).toHaveAttribute('href', '/intelligence/sentiment?signal=pso-sentiment');

    const entities = eventPanel(page, 'Identified entities');
    await expect(entities.getByText('Pakistan State Oil Company Limited', { exact: true }).first()).toBeVisible();
    const significance = eventPanel(page, 'Event significance');
    for (const label of ['Source quality', 'Corroboration', 'Event category', 'Magnitude', 'Available evidence']) {
      await expect(significance.getByText(label, { exact: true })).toBeVisible();
    }
    const timeline = eventPanel(page, 'Related events timeline');
    const related = timeline.getByRole('link', { name: volumeTitle, exact: true });
    await expect(related).toHaveAttribute('href', '/events/pso-volume-observation');
    const developments = timeline.locator('ol > li');
    await expect(developments).toHaveCount(2);
    await expect(developments.nth(0).getByRole('link', { name: volumeTitle, exact: true })).toBeVisible();
    await expect(developments.nth(0).getByText('Shared entity', { exact: true })).toBeVisible();
    await expect(developments.nth(1).getByRole('link', { name: 'Sample energy follow-up under review', exact: true })).toBeVisible();
    await expect(developments.nth(1).getByText('Same development', { exact: true })).toBeVisible();
    await screenshot(page, 'event-detail-desktop.png');
    await screenshot(page, 'event-significance-desktop.png', significance);
    await screenshot(page, 'event-timeline-desktop.png', timeline);

    await articleLink.click();
    await expect(page.getByRole('heading', { level: 1, name: energyArticle })).toBeVisible();
    await page.goBack();
    await signal.click();
    await expect(page).toHaveURL(/\/intelligence\/sentiment\?signal=pso-sentiment$/);
    await expect(page.getByRole('button', { name: 'Inspect Energy briefing sentiment' })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await related.click();
    const volumeHeading = page.getByRole('heading', { level: 1, name: volumeTitle });
    await expect(volumeHeading).toBeVisible();
    await expect(volumeHeading).toBeFocused();
    await expect(evidence.getByText('Sample PSO session-volume observation', { exact: true })).toBeVisible();
    await timeline.getByRole('link', { name: energyTitle, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: energyTitle })).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('administrator can inspect the same read-only event and unresolved entities', async ({ page }) => {
    const requests = await openFixtureSession(page, 'ADMIN');
    await page.goto('/events/technology-dispatch');
    await expect(page.getByRole('heading', { name: technologyTitle, level: 1 })).toBeVisible();
    await expect(page.getByText('Insufficient data', { exact: true }).first()).toBeVisible();
    const entities = eventPanel(page, 'Identified entities');
    await expect(entities.getByText('Ambiguous', { exact: true })).toBeVisible();
    await expect(entities.getByText('Unresolved', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /run detection|resolve entity|update significance/i })).toHaveCount(0);
    await screenshot(page, 'event-entities-desktop.png', entities);
    await page.goto('/events/energy-wire-review');
    await expect(page.getByRole('heading', { name: 'Sample energy follow-up under review', level: 1 })).toBeVisible();
    await expect(eventPanel(page, 'Classification').getByText('Conflicting evidence', { exact: true })).toBeVisible();
    await expect(eventPanel(page, 'Event significance').getByText('Evidence unavailable', { exact: true }).first()).toBeVisible();

    await page.goto('/events/cement-screening-attempt');
    await expect(eventPanel(page, 'Classification').getByText('Failed', { exact: true })).toBeVisible();
    await expect(eventPanel(page, 'Classification').getByText('Unclassified', { exact: true })).toBeVisible();
    expect(requests).toEqual([]);
  });
});

test.describe('M6 Event Detection on mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('keeps mobile detail, uncertainty and timeline reachable without horizontal page overflow', async ({ page }) => {
    const requests = await openFixtureSession(page, 'INVESTOR');
    await page.goto('/events/feed');
    await expect(page.getByRole('searchbox', { name: 'Search events', exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole('link', { name: energyTitle, exact: true }).click();
    await expect(page.getByRole('heading', { name: energyTitle, level: 1 })).toBeVisible();
    await expect(page.getByText(previewLabel, { exact: true })).toBeVisible();
    await expect(eventPanel(page, 'Related events timeline').getByRole('link', { name: volumeTitle, exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await screenshot(page, 'event-detail-mobile.png');
    expect(requests).toEqual([]);
  });
});
