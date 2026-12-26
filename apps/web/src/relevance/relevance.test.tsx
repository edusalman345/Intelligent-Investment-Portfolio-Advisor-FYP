import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createEventFixtureAdapter } from '../events/fixtures';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from './fixtures';
import { filterImpacts, filterMappings, matchHoldings, ownedPortfolios, relevanceScore, type RelevanceDataset } from './model';
import { RelevanceWorkspace } from './RelevancePreview';

const adapter = createRelevanceFixtureAdapter(createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())));

afterEach(cleanup);

describe('M7 fixture adapter', () => {
  it('projects deterministic results from canonical event records with resolvable evidence', async () => {
    const data = await adapter.loadRelevance('investor-1');
    expect(await adapter.loadRelevance('investor-1')).toEqual(data);
    const evidenceIds = {
      article: new Set(data.evidence.articles.map(record => record.id)),
      signal: new Set(data.evidence.signals.map(record => record.id)),
      observation: new Set(data.evidence.observations.map(record => record.id)),
    };
    const eventIds = new Set(data.evidence.events.map(record => record.id));
    const assetIds = new Set(data.evidence.assets.map(record => record.id));
    const entityIds = new Set(data.evidence.entities.map(record => record.id));
    const sectorIds = new Set(data.sectors.map(record => record.id));
    for (const { event, mappings, impacts, comparisons } of data.analyses) {
      expect(eventIds.has(event.id)).toBe(true);
      for (const item of mappings) {
        if (item.assetId) expect(assetIds.has(item.assetId)).toBe(true);
        if (item.entityId) expect(entityIds.has(item.entityId)).toBe(true);
      }
      for (const item of impacts) expect(sectorIds.has(item.sectorId)).toBe(true);
      for (const item of [...mappings, ...impacts]) {
        for (const ref of item.evidence) {
          expect(event.evidence).toContainEqual(ref);
          expect(evidenceIds[ref.kind].has(ref.id)).toBe(true);
        }
      }
      for (const comparison of comparisons) {
        const previous = data.evidence.events.find(record => record.id === comparison.eventId);
        expect(Date.parse(previous?.occurredAt ?? '')).toBeLessThan(Date.parse(event.occurredAt ?? ''));
      }
    }
    for (const score of data.scores) {
      const event = data.evidence.events.find(item => item.id === score.eventId);
      expect(event).toBeDefined();
      for (const factor of score.factors) {
        for (const ref of factor.evidence) expect(event?.evidence).toContainEqual(ref);
      }
    }
  });

  it('combines asset and sector filters and excludes candidate holdings from exposure', async () => {
    const data = await adapter.loadRelevance('investor-1');
    const energy = data.analyses.find(item => item.event.id === 'energy-briefing')!;
    const technology = data.analyses.find(item => item.event.id === 'technology-dispatch')!;
    const [income, growth] = ownedPortfolios(data, 'investor-1');
    if (!income || !growth) throw new Error('Expected both sample portfolios');
    expect(filterMappings(energy.mappings, data.sectors, 'OGDC', 'energy').map(item => item.relationship)).toEqual(['Indirect']);
    expect(filterMappings(energy.mappings, data.sectors, 'OGDC', 'banking')).toEqual([]);
    expect(filterImpacts(energy.impacts, data.sectors, 'HBL', '')).toEqual([]);
    expect(filterMappings(technology.mappings, data.sectors, '', '').map(item => item.relationship)).toEqual(['Uncertain', 'Unresolved']);
    expect(matchHoldings(growth, technology.mappings)).toEqual([]);
    expect(matchHoldings(income, energy.mappings).map(item => item.holding.assetId)).toEqual(['PSO', 'OGDC']);
  });

  it('scopes sample holdings and scores to the viewer and preserves unavailable values', async () => {
    const data = await adapter.loadRelevance('investor-1');
    expect(ownedPortfolios(data, 'investor-2')).toEqual([]);
    expect(relevanceScore(data, 'investor-2', 'energy-income', 'energy-briefing')).toBeUndefined();
    expect(relevanceScore(data, 'investor-1', 'other-portfolio', 'energy-briefing')).toBeUndefined();
    expect(relevanceScore(data, 'investor-1', 'energy-income', 'energy-briefing')?.score).toBe(0.74);
    expect(relevanceScore(data, 'investor-1', 'growth', 'cement-freight-note')?.score).toBeNull();
    const other = await adapter.loadRelevance('investor-2');
    const mixed = { ...data, portfolios: [...data.portfolios, ...other.portfolios] };
    expect(ownedPortfolios(mixed, 'investor-2')).toHaveLength(2);
    expect(relevanceScore(mixed, 'investor-2', 'energy-income', 'energy-briefing')).toBeUndefined();
  });
});

describe('M7 resource states', () => {
  it('shows loading, an error and a successful retry with an empty dataset', async () => {
    const dataset = await adapter.loadRelevance('investor-1');
    let attempts = 0;
    async function loadRelevance(): Promise<RelevanceDataset> {
      attempts += 1;
      if (attempts === 1) throw new Error('Test adapter failed');
      return { ...dataset, analyses: [] };
    }

    render(<MemoryRouter initialEntries={['/relevance/portfolio']}>
      <RelevanceWorkspace ownerId="investor-1" adapter={{ loadRelevance }}/>
    </MemoryRouter>);

    expect(screen.getByRole('status')).toHaveTextContent('Loading relevance preview');
    expect(await screen.findByRole('alert')).toHaveTextContent('Relevance data could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No event records are available for relevance analysis.')).toBeVisible();
  });
});
