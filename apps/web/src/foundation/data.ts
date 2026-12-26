import type { PriceBar } from '@ifms/contracts';

export interface FoundationAsset {
  readonly id: string;
  readonly name: string;
  readonly symbol: string;
}

export interface FoundationPortfolio {
  readonly id: string;
  readonly name: string;
}

export interface FoundationEvidence {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly publishedAt: string;
  readonly href?: string;
}

export interface FoundationData {
  readonly mode: 'synthetic' | 'verified';
  readonly asOf: string;
  readonly market: 'PSX';
  readonly currency: 'PKR';
  readonly timeZone: 'Asia/Karachi';
  readonly assets: readonly FoundationAsset[];
  readonly portfolios: readonly FoundationPortfolio[];
  readonly metrics: readonly { label: string; value: string; detail: string }[];
  readonly series: readonly PriceBar[];
  readonly evidence: readonly FoundationEvidence[];
  readonly confidence: number | null;
  readonly status: 'ready' | 'unavailable';
}

export interface FoundationDataAdapter {
  load(): Promise<FoundationData>;
}

const source = 'IIPA synthetic fixture';
const asOf = '2026-11-05T10:30:00.000Z';

export const fixtureDataAdapter: FoundationDataAdapter = {
  async load() {
    return {
      mode: 'synthetic',
      asOf,
      market: 'PSX',
      currency: 'PKR',
      timeZone: 'Asia/Karachi',
      assets: [{ id: 'fixture-ogdc', symbol: 'OGDC', name: 'Oil & Gas Development Company Limited' }],
      portfolios: [{ id: 'fixture-portfolio', name: 'PSX sample portfolio' }],
      metrics: [
        { label: 'Closing price', value: 'PKR 172.35', detail: 'Sample end-of-day observation' },
        { label: 'Portfolio value', value: 'PKR 86,175.00', detail: 'Sample valuation in Pakistani rupees' },
      ],
      series: [
        { time: '2026-11-03T10:30:00.000Z', open: '168.00', high: '170.80', low: '167.55', close: '170.10', volume: '421000', source, isDemo: true },
        { time: '2026-11-04T10:30:00.000Z', open: '170.10', high: '171.80', low: '168.75', close: '169.85', volume: '384000', source, isDemo: true },
        { time: asOf, open: '169.85', high: '173.20', low: '169.40', close: '172.35', volume: '476000', source, isDemo: true },
      ],
      evidence: [{ id: 'fixture-sample-market-note', title: 'Sample market note used for the design preview', source, publishedAt: asOf }],
      confidence: 0.72,
      status: 'ready',
    };
  },
};
