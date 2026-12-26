import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { fixtureDataAdapter } from '../foundation/data';
import { createEventFixtureAdapter } from '../events/fixtures';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';
import { createRiskFixtureAdapter } from './fixtures';
import { eventExposures, filterRiskPositions, ownedRiskSnapshots, pricedCoverage, type RiskDataset } from './model';
import { RiskWorkspace } from './RiskPreview';

const relevance = createRelevanceFixtureAdapter(createEventFixtureAdapter(
  createIntelligenceFixtureAdapter(createNewsFixtureAdapter()),
));
const adapter = createRiskFixtureAdapter(relevance, fixtureDataAdapter);

afterEach(cleanup);

describe('M8 sample snapshot adapter', () => {
  it('preserves M7 holdings and dates, with a separate priced-portion denominator', async () => {
    const data = await adapter.loadRisk('alpha');
    const m7 = await relevance.loadRelevance('alpha');
    expect(await adapter.loadRisk('alpha')).toEqual(data);
    expect(data.snapshots.map(snapshot => snapshot.portfolio)).toEqual(m7.portfolios);
    for (const snapshot of data.snapshots) {
      const weights = snapshot.positions.flatMap(row => row.pricedWeight === null ? [] : [row.pricedWeight]);
      expect(weights.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
      expect(snapshot.sectors.reduce((sum, row) => sum + (row.pricedWeight ?? 0), 0)).toBeCloseTo(1);
      expect(snapshot.positions.every(row => row.quote === null || row.quote.asOf === snapshot.portfolio.holdingsAsOf)).toBe(true);
      expect(snapshot.volatility.every(window => window.through <= snapshot.assessedAt.slice(0, 10))).toBe(true);
    }
    const growth = data.snapshots.find(snapshot => snapshot.portfolio.id === 'growth')!;
    expect(pricedCoverage(growth.positions)).toBe(1);
    const unpriced = growth.positions.find(row => row.holding.assetId === 'SYS');
    expect(unpriced).toMatchObject({ quote: null, pricedWeight: null, holding: { valuePkr: null, weight: null } });
    expect(growth.positions.find(row => row.holding.assetId === 'LUCK')).toMatchObject({ pricedWeight: 1, holding: { weight: null } });
    expect(growth.volatility.every(window => window.latestValue === null && window.points.length === 0)).toBe(true);
  });

  it('checks owner scope even when a replaceable adapter returns repeated catalog IDs', async () => {
    const alpha = await adapter.loadRisk('alpha');
    const bravo = await adapter.loadRisk('bravo');
    expect(ownedRiskSnapshots(alpha, 'bravo')).toEqual([]);
    const mixed = { ...alpha, snapshots: [...alpha.snapshots, ...bravo.snapshots] };
    expect(ownedRiskSnapshots(mixed, 'bravo')).toEqual(bravo.snapshots);
    expect(ownedRiskSnapshots(mixed, 'bravo').every(snapshot => snapshot.portfolio.ownerId === 'bravo')).toBe(true);
  });

  it('joins M7 confirmed mappings by holding ID and ignores unresolved candidates', async () => {
    const data = await adapter.loadRisk('alpha');
    const income = data.snapshots.find(snapshot => snapshot.portfolio.id === 'energy-income')!;
    const growth = data.snapshots.find(snapshot => snapshot.portfolio.id === 'growth')!;
    const pso = filterRiskPositions(income.positions, 'PSO', 'energy');
    const exposure = eventExposures(income, data.relevance.analyses, pso, 'energy-briefing');
    expect(exposure.map(result => result.event.id)).toEqual(['energy-briefing']);
    expect(exposure[0]?.matches.map(({ holding, mapping }) => [holding.assetId, mapping.relationship])).toEqual([['PSO', 'Direct']]);
    expect(filterRiskPositions(income.positions, 'PSO', 'banking')).toEqual([]);
    expect(eventExposures(growth, data.relevance.analyses, growth.positions, 'technology-dispatch')).toEqual([]);
  });
});

it('shows loading, adapter failure, retry and a session-scoped empty state', async () => {
  const data = await adapter.loadRisk('other-account');
  let calls = 0;
  async function loadRisk(): Promise<RiskDataset> {
    calls += 1;
    if (calls === 1) throw new Error('Test adapter failure');
    return data;
  }
  render(<MemoryRouter initialEntries={['/risk']}>
    <RiskWorkspace adapter={{ loadRisk }} ownerId="current-account"/>
  </MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('Loading portfolio risk preview');
  expect(await screen.findByRole('alert')).toHaveTextContent('Portfolio risk data could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No sample portfolio risk snapshots are available for this session.')).toBeVisible();
});

it('does not present a prior holding value as priced when its supporting quote is missing', async () => {
  const data = await adapter.loadRisk('alpha');
  const snapshot = data.snapshots[0]!;
  const positions = snapshot.positions.map(position => position.holding.assetId === 'PSO'
    ? { ...position, quote: null } : position);
  render(<MemoryRouter initialEntries={['/risk/allocation?view=table']}>
    <RiskWorkspace adapter={{ loadRisk: async () => ({ ...data, snapshots: [{ ...snapshot, positions }] }) }} ownerId="alpha"/>
  </MemoryRouter>);
  expect(await screen.findByText('2 of 3 holdings priced')).toBeVisible();
  const row = screen.getByRole('row', { name: /PSO/ });
  expect(within(row).getByText('Unpriced')).toBeVisible();
  expect(within(row).queryByText('28%', { exact: true })).toBeNull();
});
