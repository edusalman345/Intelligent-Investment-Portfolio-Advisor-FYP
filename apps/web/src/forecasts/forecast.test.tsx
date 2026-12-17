import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { fixtureDataAdapter } from '../foundation/data';
import { createNewsFixtureAdapter } from '../news/fixtures';
import { createForecastFixtureAdapter } from './fixtures';
import { comparableForecastEvaluations, historyWindow, observationDay, observationsAtCutoff } from './model';
import { ForecastWorkspace } from './ForecastPreview';

const adapter = createForecastFixtureAdapter(createNewsFixtureAdapter(), fixtureDataAdapter);

afterEach(cleanup);

describe('M9 fixture data', () => {
  it('preserves the snapshot and separates observed closes from forecast targets', async () => {
    const data = await adapter.loadForecasts();
    const training = await adapter.loadTraining();
    expect(await adapter.loadForecasts()).toEqual(data);
    for (const run of data.runs) {
      const history = data.histories.find(item => item.asset.id === run.assetId)!;
      const cutoff = run.inputCutoff!;
      expect(run.currency).toBe(history.asset.currency);
      if (run.status === 'completed') {
        const model = training.find(item => item.modelVersion === run.modelVersion && item.status === 'completed');
        expect(Date.parse(model?.finishedAt ?? '')).toBeLessThan(Date.parse(run.generatedAt ?? ''));
      }
      expect(observationsAtCutoff(history, run).every(row => Date.parse(row.time) <= Date.parse(cutoff))).toBe(true);
      for (const point of run.points) {
        expect(point.date > observationDay(cutoff)).toBe(true);
        if (point.interval) {
          expect(Number(point.interval.lower)).toBeLessThanOrEqual(Number(point.estimate));
          expect(Number(point.interval.upper)).toBeGreaterThanOrEqual(Number(point.estimate));
        }
      }
    }
    const ogdc = data.histories.find(item => item.asset.id === 'OGDC')!;
    expect(ogdc.asset.marketHref).toBe('/modules/preview');
    const pso = data.histories.find(item => item.asset.id === 'PSO')!;
    expect(pso.asset.marketHref).toBeUndefined();
    const gap = historyWindow(pso, '2026-12-09', '2026-12-11');
    expect(gap.sessions).toHaveLength(3);
    expect(gap.rows).toHaveLength(2);
  });

  it('requires the same horizon, holdout, realized closes and metric definitions to compare evaluations', async () => {
    const data = await adapter.loadForecasts();
    const [candidate, previous, longer, awaiting] = data.evaluations;
    if (!candidate || !previous || !longer || !awaiting) throw new Error('Expected fixture evaluation records');
    expect(comparableForecastEvaluations(candidate, previous)).toBe(true);
    expect(comparableForecastEvaluations(candidate, longer)).toBe(false);
    expect(comparableForecastEvaluations(candidate, awaiting)).toBe(false);
    expect(comparableForecastEvaluations(candidate, { ...previous, currency: 'PKR', rows: [] })).toBe(false);
    expect(comparableForecastEvaluations(candidate, {
      ...previous, metrics: previous.metrics.map(metric => ({ ...metric, definition: 'Different calculation' })),
    })).toBe(false);
    const history = data.histories.find(item => item.asset.id === 'OGDC')!;
    const training = await adapter.loadTraining();
    for (const row of candidate.rows) {
      expect(history.observations.find(point => observationDay(point.time) === row.date)?.close).toBe(row.actual);
    }
    for (const record of data.evaluations.filter(item => item.status === 'completed')) {
      const model = training.find(run => run.modelVersion === record.modelVersion);
      for (const row of record.rows) {
        const issuedAt = Date.parse(row.issuedAt ?? '');
        expect(Date.parse(model?.finishedAt ?? '')).toBeLessThan(issuedAt);
        expect(issuedAt).toBeLessThan(Date.parse(row.date));
      }
    }
  });

  it('returns deterministic generation outcomes and rejects an unsupported pair', async () => {
    const data = await adapter.loadForecasts();
    for (const [asset, horizon, status] of [
      ['OGDC', '2-sessions', 'completed'], ['PSO', '2-sessions', 'failed'], ['SYS', '1-session', 'insufficient'],
    ] as const) {
      const run = await adapter.generate(asset, horizon);
      expect(run.status).toBe(status);
      expect(run).toEqual(data.runs.find(item => item.id === run.id));
    }
    await expect(adapter.generate('OGDC', '365-days')).rejects.toThrow('unavailable');
  });
});

it('keeps the training adapter uncalled for investors even on direct navigation', async () => {
  const loadTraining = vi.fn(adapter.loadTraining);
  render(<MemoryRouter initialEntries={['/forecasts/training']}>
    <ForecastWorkspace adapter={{ ...adapter, loadTraining }} admin={false}/>
  </MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Administrator access is required');
  expect(loadTraining).not.toHaveBeenCalled();
});

it('offers a retry after a failed load and identifies an empty catalog', async () => {
  const data = await adapter.loadForecasts();
  const loadForecasts = vi.fn(adapter.loadForecasts)
    .mockRejectedValueOnce(new Error('Fixture error'))
    .mockResolvedValueOnce({ ...data, histories: [] });
  render(<MemoryRouter initialEntries={['/forecasts']}>
    <ForecastWorkspace adapter={{ ...adapter, loadForecasts }} admin={false}/>
  </MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('Loading forecasting preview');
  expect(await screen.findByRole('alert')).toHaveTextContent('Forecast data could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No sample forecasting assets are available.')).toBeVisible();
});
