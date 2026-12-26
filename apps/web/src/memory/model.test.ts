import { describe, expect, it } from 'vitest';
import { createMonitor, emergingThemes, loadMemory, monitorTimeline, type MonitorDraft } from './model';

const ownerId = 'preview-investor';
const eventDraft = {
  kind: 'event',
  name: 'Research update',
  eventId: '',
  targetDate: '',
  notes: '  Review the schedule.  ',
  status: 'postponed',
  preference: 'date-changes',
} satisfies MonitorDraft;

describe('event memory preview', () => {
  it('saves a custom event with an unknown date under the viewer and validates linked events and calendar dates', async () => {
    const data = await loadMemory(ownerId);
    expect(createMonitor(data, ownerId, data.monitors, eventDraft, new Date('2026-12-16T06:30:00Z'))).toEqual({
      ok: true,
      monitor: {
        ...eventDraft,
        id: expect.any(String),
        ownerId,
        eventId: null,
        targetDate: null,
        notes: 'Review the schedule.',
        createdAt: '2026-12-16T06:30:00.000Z',
      },
    });
    expect(createMonitor(data, ownerId, data.monitors, {
      ...eventDraft, name: '', eventId: 'energy-briefing', targetDate: '2028-02-29',
    })).toMatchObject({ ok: true, monitor: { name: 'Sample energy import-cost briefing', eventId: 'energy-briefing' } });
    for (const draft of [
      { ...eventDraft, name: ' ' },
      { ...eventDraft, eventId: 'unavailable' },
      { ...eventDraft, eventId: 'cement-screening-attempt' },
      { ...eventDraft, targetDate: '2027-02-29' },
      { ...eventDraft, notes: 'a'.repeat(301) },
    ]) expect(createMonitor(data, ownerId, data.monitors, draft).ok).toBe(false);
    expect(createMonitor(data, '', data.monitors, eventDraft).ok).toBe(false);
  });

  it('uses stable issuer IDs and validates duplicate or broad topics within each account', async () => {
    const data = await loadMemory(ownerId);
    const company = { kind: 'company', assetId: 'PSO', notes: '' } as const;
    const topic = { kind: 'topic', keyword: '  IMPORT-costs ', notes: '' } as const;
    expect(createMonitor(data, ownerId, data.monitors, company)).toMatchObject({ ok: false, message: 'You already monitor this company.' });
    expect(createMonitor(data, ownerId, data.monitors, topic)).toMatchObject({ ok: false, message: 'You already monitor this topic.' });
    expect(createMonitor(data, ownerId, data.monitors, { ...topic, keyword: 'News' }).ok).toBe(false);
    expect(createMonitor(data, ownerId, data.monitors, { ...company, assetId: 'Pakistan State Oil' }).ok).toBe(false);
    expect(createMonitor(data, 'other-investor', data.monitors, company)).toMatchObject({
      ok: true, monitor: { ownerId: 'other-investor', assetId: 'PSO' },
    });
  });

  it('orders occurrences and deduplicates canonical coverage with traceable M6 and M7 evidence', async () => {
    const data = await loadMemory(ownerId);
    const company = data.monitors.find(item => item.kind === 'company');
    if (!company) throw new Error('The company fixture is missing.');
    const timeline = monitorTimeline(data, company, ownerId);
    expect(timeline.map(entry => entry.event.id)).toEqual(['energy-briefing', 'pso-volume-observation']);
    expect(timeline[0]).toMatchObject({
      basis: 'Occurred',
      happenedAt: '2026-12-11T04:30:00Z',
      relationship: 'Resolved company: Pakistan State Oil Company Limited',
      duplicateCoverage: 1,
      relevanceHref: '/relevance/assets?event=energy-briefing',
    });
    expect(timeline[0]?.evidence.filter(ref => ref.kind === 'article').map(ref => ref.id)).toEqual(['energy-import-cost-scenarios']);
    expect(monitorTimeline(data, company, 'other-investor')).toEqual([]);
  });

  it('shows no matches for ambiguous issuer evidence and labels a detected-only timestamp for text matches', async () => {
    const data = await loadMemory(ownerId);
    const company = createMonitor(data, ownerId, data.monitors, { kind: 'company', assetId: 'SYS', notes: '' });
    const topic = createMonitor(data, ownerId, data.monitors, { kind: 'topic', keyword: 'technology dispatch', notes: '' });
    if (!company.ok || !topic.ok) throw new Error('Could not create valid sample monitors.');
    expect(monitorTimeline(data, company.monitor, ownerId)).toEqual([]);
    expect(monitorTimeline(data, topic.monitor, ownerId)).toMatchObject([{ basis: 'Detected', event: { id: 'technology-dispatch' } }]);
  });

  it('shows owner-specific theme relevance and counts independent news and market evidence separately', async () => {
    const data = await loadMemory(ownerId);
    expect(emergingThemes(data, data.monitors, ownerId)).toMatchObject([{
      id: 'energy-import-costs', status: 'candidate',
      firstSeen: '2026-12-11T04:30:00Z', lastSeen: '2026-12-11T10:00:00Z',
      newsCount: 1, marketCount: 1,
      monitorNames: ['Sample energy briefing follow-up', 'Pakistan State Oil Company Limited', 'Energy import costs'],
    }]);
    const bank = createMonitor(data, ownerId, data.monitors, { kind: 'company', assetId: 'HBL', notes: '' });
    if (!bank.ok) throw new Error('Could not create a valid banking monitor.');
    expect(emergingThemes(data, [bank.monitor], ownerId)).toMatchObject([{
      id: 'deposit-planning', status: 'limited', newsCount: 1, marketCount: 0,
    }]);
    expect(emergingThemes(data, data.monitors, 'other-investor')).toEqual([]);
  });
});
