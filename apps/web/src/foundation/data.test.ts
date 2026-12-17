import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixtureDataAdapter } from './data';
import { moduleGroups, modules } from './modules';

afterEach(() => vi.unstubAllGlobals());

describe('frontend foundation', () => {
  it('includes every approved feature once across the grouped modules', () => {
    expect(modules.map(module => module.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const prefixes = ['AUTH', 'PORT', 'MDAT', 'ML', 'NEWS', 'EVENT', 'REL', 'RISK', 'FCST', 'SCEN', 'MEM', 'ALERT'];
    expect(modules.flatMap(module => module.features.map(feature => feature.id))).toEqual(
      prefixes.flatMap(prefix => ['01', '02', '03', '04', '05'].map(index => `${prefix}-${index}`)),
    );
    expect(moduleGroups.flatMap(group => group.modules)).toEqual(modules);
    expect(modules.flatMap(module => module.liveRoute ?? [])).toEqual(['/settings', '/portfolios', '/markets']);
  });

  it('serves deterministic PSX fixtures independently of fetch', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const first = await fixtureDataAdapter.load();
    expect(first).toEqual(await fixtureDataAdapter.load());
    expect(first).toMatchObject({ mode: 'synthetic', market: 'PSX', currency: 'PKR', timeZone: 'Asia/Karachi' });
    expect(first.series).toHaveLength(3);
    expect(first.series.every(bar => bar.isDemo)).toBe(true);
    expect(first.evidence.every(item => !item.href)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
});
