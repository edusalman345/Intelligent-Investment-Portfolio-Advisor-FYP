import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Session } from '@ifms/contracts';
import { expect, test, type Page } from '@playwright/test';

const briefing = 'Sample energy import-cost briefing';
const volume = 'Sample PSO volume observation';
const freight = 'Sample cement freight comparison';
const technology = 'Sample technology dispatch';
const label = 'Design preview \u00b7 synthetic data';

async function interceptSession(page: Page, role: 'INVESTOR' | 'ADMIN' | null) {
  const unexpected: string[] = [];
  const session: Session = {
    user: role ? {
      id: '679cc23c-1816-46da-b22d-f169c1698eb2',
      email: 'relevance-preview@example.test',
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
      return;
    }
    // Links into functional modules now make protected reads outside the M7 preview.
    if (request.method() === 'GET' && /^\/api\/v1\/(news|intelligence)(?:\/|$)/.test(path)) {
      await route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE', message: 'Preview test' } } });
      return;
    }
    unexpected.push(`${request.method()} ${path}`);
    await route.abort();
  });
  return unexpected;
}

async function capture(page: Page, name: string) {
  if (process.env.IIPA_M7_SCREENSHOTS !== '1') return;
  const dir = resolve(process.env.IIPA_SCREENSHOT_ROOT ?? 'docs/ui-evidence', 'm7-relevance');
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: resolve(dir, name), fullPage: true, animations: 'disabled', timeout: 10000 });
}

test.describe('M7 Impact Relevance desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('requires a signed-in session on every preview route', async ({ page }) => {
    const unexpected = await interceptSession(page, null);
    for (const section of ['', '/assets', '/portfolio', '/sectors', '/history', '/scores']) {
      await page.goto(`/relevance${section}`);
      await expect(page).toHaveURL(/\/login$/);
    }
    expect(unexpected).toEqual([]);
  });

  test('opens overview from Modules and traces a mapping to M6 and M5', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/modules');
    await page.getByRole('link', { name: 'Open Impact Relevance preview' }).click();
    await expect(page.getByRole('heading', { name: 'Impact & Relevance', level: 1 })).toBeVisible();
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    await expect(page.getByText('Synthetic score 74%', { exact: true })).toBeVisible();
    await capture(page, 'relevance-overview-desktop.png');

    await page.getByRole('link', { name: briefing, exact: true }).click();
    await expect(page).toHaveURL(/\/relevance\/assets\?event=energy-briefing$/);
    await expect(page.getByText('Direct', { exact: true })).toBeVisible();
    await expect(page.getByText('Indirect', { exact: true })).toBeVisible();
    await expect(page.getByText('Synthetic link score 78%', { exact: true })).toBeVisible();
    await expect(page.getByText('Possible procurement costs', { exact: false })).toBeVisible();
    await capture(page, 'asset-mapping-desktop.png');

    await page.getByRole('combobox', { name: 'PSX asset' }).selectOption('OGDC');
    await expect(page.getByText('Direct', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Indirect', { exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Sector', exact: true }).selectOption('banking');
    await expect(page.getByText('No asset mappings match these filters.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Sector', exact: true }).selectOption('');
    await page.getByRole('combobox', { name: 'PSX asset' }).selectOption('all');

    await page.getByRole('link', { name: 'Energy import-cost scenarios in a sample sector briefing' }).first().click();
    await expect(page).toHaveURL(/\/news\/energy-import-cost-scenarios$/);
    await page.goBack();
    await page.getByRole('link', { name: 'Open M6 event record' }).click();
    await expect(page).toHaveURL(/\/events\/energy-briefing$/);
    await page.getByRole('link', { name: 'Explore impact relevance' }).click();
    await expect(page).toHaveURL(/\/relevance\?event=energy-briefing$/);

    await page.getByRole('link', { name: 'Asset mapping', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Asset-Event Mapping', level: 1 })).toBeVisible();
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('technology-dispatch');
    await expect(page.getByRole('heading', { name: technology })).toBeVisible();
    await expect(page.getByText('Uncertain', { exact: true })).toBeVisible();
    await expect(page.getByText('Unresolved', { exact: true })).toBeVisible();
    await capture(page, 'asset-mapping-uncertainty-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('filters owned portfolios and shows coverage, stale and unavailable holdings', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/relevance/portfolio');
    const holdings = page.getByRole('table', { name: 'Matched PSX holdings' });
    await expect(holdings.getByRole('row')).toHaveCount(3);
    await expect(holdings.getByText('28%', { exact: true })).toBeVisible();
    await expect(page.getByText('M6 general significance')).toBeVisible();
    await expect(page.getByText('Synthetic portfolio relevance')).toBeVisible();
    await expect(page.getByText('74%', { exact: true })).toBeVisible();
    await capture(page, 'portfolio-relevance-desktop.png');

    await page.getByRole('combobox', { name: 'Owned sample portfolio' }).selectOption('growth');
    await expect(page.getByText('This sample holdings snapshot predates the event records.')).toBeVisible();
    await expect(page.getByText('No holdings match the supported asset mappings.')).toBeVisible();
    await expect(page).toHaveURL(/portfolio=growth/);
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('cement-freight-note');
    await expect(holdings.getByText('Unavailable', { exact: true })).toBeVisible();
    await expect(page.getByText('Portfolio weight is unavailable where valuation coverage is incomplete.')).toBeVisible();
    await capture(page, 'portfolio-relevance-stale-desktop.png');

    await page.goto('/relevance/portfolio?portfolio=other-user-portfolio');
    await expect(page.getByText('This sample portfolio is unavailable in your session.')).toBeVisible();
    await expect(holdings).toHaveCount(0);
    expect(unexpected).toEqual([]);
  });

  test('shows supported directions and constituent evidence for matching sectors', async ({ page }) => {
    const unexpected = await interceptSession(page, 'ADMIN');
    await page.goto('/relevance/sectors');
    await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
    await expect(page.getByText('Upward', { exact: true })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Sample sector constituents' }).getByText(/PSX:OGDC/)).toBeVisible();
    await capture(page, 'sector-impact-desktop.png');

    await page.getByRole('combobox', { name: 'Sector', exact: true }).selectOption('banking');
    await expect(page.getByText('No sector assessments match these filters.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('bank-deposit-note');
    await expect(page.getByRole('heading', { name: 'Commercial Banks', exact: true })).toBeVisible();
    await expect(page.getByText('Undetermined', { exact: true })).toBeVisible();
    await expect(page.getByText('Confidence unavailable', { exact: true })).toBeVisible();
    expect(unexpected).toEqual([]);
  });

  test('changes historical comparison and handles missing history and evidence', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/relevance/history?event=pso-volume-observation');
    await expect(page.getByRole('heading', { name: volume }).first()).toBeVisible();
    await expect(page.getByText('67%', { exact: true })).toBeVisible();
    await expect(page.getByText('Future outcomes can differ.', { exact: false })).toBeVisible();
    await capture(page, 'historical-comparison-desktop.png');

    await page.getByRole('combobox', { name: 'Earlier event' }).selectOption('cement-freight-note');
    await expect(page.getByRole('link', { name: freight, exact: true })).toBeVisible();
    await expect(page.getByText('24%', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/comparison=cement-freight-note$/);
    await page.getByRole('link', { name: 'Sample PSO session-volume observation' }).click();
    await expect(page).toHaveURL(/\/intelligence\/anomalies\?signal=pso-volume-anomaly$/);
    await page.goBack();
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('technology-dispatch');
    await expect(page.getByText('Insufficient historical evidence for a comparable earlier event.')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Earlier event' })).toBeDisabled();
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('bank-deposit-note');
    await expect(page.getByText('1,350,000 shares', { exact: false })).toBeVisible();
    await capture(page, 'historical-observation-desktop.png');
    expect(unexpected).toEqual([]);
  });

  test('inspects score factors, exact M4 evidence and missing inputs', async ({ page }) => {
    const unexpected = await interceptSession(page, 'INVESTOR');
    await page.goto('/relevance/scores');
    await expect(page.getByText('74%', { exact: true })).toBeVisible();
    await expect(page.getByText('66%', { exact: true })).toBeVisible();
    await expect(page.getByText('preview-relevance-v1')).toBeVisible();
    await expect(page.locator('time')).toHaveAttribute('datetime', '2026-12-12T06:20:00Z');
    await page.getByText('Evidence coverage', { exact: false }).click();
    await page.getByText('Observed cost change', { exact: false }).click();
    await expect(page.getByText('This input is unavailable for the selected event and portfolio.')).toBeVisible();
    await capture(page, 'relevance-scoring-desktop.png');

    await page.getByRole('link', { name: 'Energy briefing sentiment' }).click();
    await expect(page).toHaveURL(/\/intelligence\/sentiment\?signal=pso-sentiment$/);
    await page.goBack();
    await page.getByRole('combobox', { name: 'Owned sample portfolio' }).selectOption('growth');
    await page.getByRole('combobox', { name: 'Event', exact: true }).selectOption('cement-freight-note');
    await expect(page.getByText('Insufficient evidence to produce a sample relevance score.')).toBeVisible();
    await expect(page.getByText('Missing input', { exact: true })).toHaveCount(2);
    expect(unexpected).toEqual([]);
  });
});

test('M7 mobile tabs and controls remain within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const unexpected = await interceptSession(page, 'INVESTOR');
  await page.goto('/relevance');
  await expect(page.getByText(label, { exact: true })).toBeVisible();
  const sectionNav = page.getByRole('navigation', { name: 'Impact Relevance sections' });
  for (const tab of ['Overview', 'Asset mapping', 'Portfolio relevance', 'Sector impact', 'Historical comparison', 'Relevance scoring']) {
    await sectionNav.getByRole('link', { name: tab, exact: true }).click();
    await expect(sectionNav.getByRole('link', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await expect(page.getByText('74%', { exact: true })).toBeVisible();
  await capture(page, 'relevance-scoring-mobile.png');
  expect(unexpected).toEqual([]);
});
