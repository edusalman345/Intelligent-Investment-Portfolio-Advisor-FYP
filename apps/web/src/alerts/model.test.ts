import { describe, expect, it } from 'vitest';
import { loadMemory } from '../memory/model';
import {
  answerQuestion, assistantQuestions, filterAlerts, loadAlerts, updateAlertStatus,
} from './model';

const ownerId = 'sample-alert-viewer';

describe('alerts preview model', () => {
  it('joins owned portfolio, watchlist and monitor examples to canonical evidence', async () => {
    const data = await loadAlerts(ownerId);
    const memory = await loadMemory(ownerId);
    const alert = data.alerts.find(item => item.id === 'energy-exposure');
    expect(alert).toMatchObject({
      ownerId,
      assetIds: ['PSO', 'OGDC'],
      target: { kind: 'portfolio', id: 'energy-income', availability: 'available' },
      portfolioRelevance: { ownerId, portfolioId: 'energy-income', eventId: 'energy-briefing', score: 0.74 },
    });
    expect(alert?.event).toEqual(memory.evidence.events.find(item => item.id === 'energy-briefing'));
    expect(alert?.references.filter(item => item.module === 'M5').map(item => item.href)).toEqual(['/news/energy-import-cost-scenarios']);
    expect(alert?.references).toEqual(expect.arrayContaining([
      expect.objectContaining({ module: 'M6', href: '/events/energy-briefing' }),
      expect.objectContaining({ module: 'M7', href: '/relevance/scores?event=energy-briefing&portfolio=energy-income' }),
      expect.objectContaining({ module: 'M11', href: '/monitoring/timeline?item=sample-energy-follow-up' }),
    ]));
    expect(data.alerts.find(item => item.id === 'pso-watchlist-volume')).toMatchObject({
      assetIds: ['PSO'], target: { kind: 'watchlist', href: null }, portfolioRelevance: null,
    });
    const monitor = memory.monitors.find(item => item.id === 'sample-energy-follow-up');
    expect(data.alerts.find(item => item.id === 'energy-monitor-review')).toMatchObject({
      target: { id: monitor?.id, name: monitor?.name, kind: 'monitor' },
      evidenceStatus: 'Conflicting', priority: 'Unavailable',
    });
  });

  it('sorts stored tiers, applies newest-first tie ordering and filters unavailable and archived records', async () => {
    const { alerts } = await loadAlerts(ownerId);
    expect(filterAlerts(alerts, ownerId).map(item => item.id)).toEqual([
      'energy-exposure', 'pso-watchlist-volume', 'archived-banking-review', 'cement-freight-review',
      'energy-monitor-review', 'technology-dispatch-review',
    ]);
    expect(filterAlerts(alerts, ownerId, {}, 'recent')[0]?.id).toBe('energy-monitor-review');
    const missing = filterAlerts(alerts, ownerId, { priority: 'Unavailable', portfolioId: 'sample-retired-research' });
    expect(missing).toMatchObject([{
      assetIds: [], evidenceStatus: 'Insufficient', target: { availability: 'unavailable', href: null }, portfolioRelevance: null,
    }]);
    const archived = filterAlerts(alerts, ownerId, { status: 'dismissed', category: 'Portfolio exposure' });
    expect(archived).toMatchObject([{ target: { availability: 'archived', href: null }, dismissedAt: '2026-12-13T09:30:00Z' }]);
    expect(filterAlerts(alerts, ownerId, { portfolioId: 'growth' })).toMatchObject([{
      evidenceStatus: 'Stale', portfolioRelevance: { score: null },
    }]);
    expect(filterAlerts(alerts, 'another-viewer')).toEqual([]);
  });

  it('timestamps local state changes and leaves other owners and dismissed items unchanged', async () => {
    const { alerts } = await loadAlerts(ownerId);
    const id = 'energy-exposure';
    const readAt = '2026-12-17T06:00:00.000Z';
    const dismissAt = '2026-12-17T06:01:00.000Z';
    expect(updateAlertStatus(alerts, 'another-viewer', id, 'read', readAt)).toEqual(alerts);
    expect(updateAlertStatus(alerts, ownerId, id, 'read', '2026-12-12T06:00:00Z')).toEqual(alerts);
    const read = updateAlertStatus(alerts, ownerId, id, 'read', readAt);
    expect(read.find(item => item.id === id)).toMatchObject({ status: 'read', readAt, dismissedAt: null });
    const dismissed = updateAlertStatus(read, ownerId, id, 'dismissed', dismissAt);
    expect(dismissed.find(item => item.id === id)).toMatchObject({ status: 'dismissed', readAt, dismissedAt: dismissAt });
    expect(updateAlertStatus(dismissed, ownerId, id, 'read', dismissAt)).toEqual(dismissed);
    expect(alerts.find(item => item.id === id)).toMatchObject({ status: 'unread', readAt: null, dismissedAt: null });
    expect((await loadAlerts(ownerId)).alerts.find(item => item.id === id)?.status).toBe('unread');
  });

  it('returns deterministic cited answers and withholds unsupported or unavailable responses', async () => {
    const data = await loadAlerts(ownerId);
    const [energy, volume, conflict, insufficient] = assistantQuestions;
    if (!energy || !volume || !conflict || !insufficient) throw new Error('Expected four sample prompts.');
    const answer = answerQuestion(data, ownerId, energy);
    expect(answer).toMatchObject({ status: 'answered', citations: expect.arrayContaining([expect.objectContaining({ module: 'M7' })]) });
    expect(answerQuestion(data, ownerId, `  ${energy.toUpperCase()}  `)).toEqual(answer);
    expect(answerQuestion(data, ownerId, volume)).toMatchObject({
      status: 'answered', citations: expect.arrayContaining([expect.objectContaining({ module: 'M4' })]),
    });
    for (const question of [conflict, insufficient]) {
      expect(answerQuestion(data, ownerId, question)).toMatchObject({
        status: 'insufficient', citations: expect.arrayContaining([expect.objectContaining({ module: 'M6' })]),
      });
    }
    expect(answerQuestion(data, ownerId, energy + ' Should I buy PSO?')).toMatchObject({ status: 'unsupported', citations: [] });
    expect(answerQuestion(data, 'other-viewer', energy)).toMatchObject({ status: 'insufficient', citations: [] });
    expect(answerQuestion({ ...data, alerts: [] }, ownerId, energy)).toMatchObject({ status: 'insufficient', citations: [] });
    const withoutRelevance = data.alerts.map(alert => ({
      ...alert,
      references: alert.references.filter(reference => reference.module !== 'M7'),
    }));
    expect(answerQuestion({ ...data, alerts: withoutRelevance }, ownerId, energy))
      .toMatchObject({ status: 'insufficient', citations: [] });
  });
});
