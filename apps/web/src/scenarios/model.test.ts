import { describe, expect, it } from 'vitest';
import { fixtureDataAdapter } from '../foundation/data';
import { createEventFixtureAdapter } from '../events/fixtures';
import { createIntelligenceFixtureAdapter } from '../intelligence/fixtures';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createRelevanceFixtureAdapter } from '../relevance/fixtures';
import { createRiskFixtureAdapter } from '../risk/fixtures';
import { createScenarioAdapter, scenarioPresets } from './fixtures';
import { pricingWarning, validateAssumptions } from './model';

const adapter = createScenarioAdapter(createRiskFixtureAdapter(createRelevanceFixtureAdapter(
  createEventFixtureAdapter(createIntelligenceFixtureAdapter(createNewsFixtureAdapter())),
), fixtureDataAdapter));

describe('scenario fixture baselines and assumptions', () => {
  it('rejects overlap, invalid ranges and assets outside the selected portfolio', async () => {
    const { snapshots: [baseline] } = await adapter.load('owner');
    expect(validateAssumptions(baseline!, [scenarioPresets.market, scenarioPresets.pso]).join(' ')).toContain('Overlapping assumptions');
    expect(validateAssumptions(baseline!, [{ ...scenarioPresets.pso, value: '-100.01' }])).not.toHaveLength(0);
    expect(validateAssumptions(baseline!, [{ ...scenarioPresets.pso, target: 'SYS' }])).not.toHaveLength(0);
    expect(validateAssumptions(baseline!, [{ ...scenarioPresets.pso, value: '-100' }])).toEqual([]);
  });

  it('rejects another owner and distinguishes matching and unsupported scenarios', async () => {
    const { snapshots: [baseline, growth] } = await adapter.load('owner');
    const request = { id: 'test', name: 'PSO repricing', baseline: baseline!, assumptions: [scenarioPresets.psoPrice] };
    await expect(adapter.simulate('other', request)).rejects.toThrow('baseline unavailable');
    const result = await adapter.simulate('owner', request);
    expect(result.outcome?.valuePkr).toBe('1014000.00');
    expect(result.outcome?.assets.reduce((sum, entry) => sum + Number(entry.valuePkr), 0)).toBe(1014000);
    expect(result.outcome?.sectors.reduce((sum, entry) => sum + Number(entry.valuePkr), 0)).toBe(1014000);
    expect(result.baseline.portfolio.holdingsAsOf).toBe(baseline?.portfolio.holdingsAsOf);
    expect(pricingWarning(growth!)).toContain('SYS');
    const unsupported = await adapter.simulate('owner', { ...request, assumptions: [{ ...scenarioPresets.pso, value: '12' }] });
    expect(unsupported).toMatchObject({ status: 'unavailable', outcome: null });
  });
});
