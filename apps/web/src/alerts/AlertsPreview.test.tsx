import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AlertsWorkspace } from './AlertsPreview';
import { loadAlerts } from './model';

afterEach(cleanup);

it('shows loading, recovers on retry and renders the empty inbox', async () => {
  const data = await loadAlerts('sample-viewer');
  const load = vi.fn().mockRejectedValueOnce(new Error('Test fixture failure'))
    .mockResolvedValueOnce({ ...data, alerts: [] });
  render(<MemoryRouter initialEntries={['/alerts']}>
    <AlertsWorkspace ownerId="sample-viewer" loadAlertsForOwner={load}/>
  </MemoryRouter>);

  expect(screen.getByRole('status')).toHaveTextContent('Loading Alerts Assistant');
  expect(await screen.findByRole('alert')).toHaveTextContent('The sample alerts could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No alerts match these filters.')).toBeVisible();
  expect(load).toHaveBeenCalledTimes(2);
});

it('refuses an alert dataset scoped to another viewer', async () => {
  const data = await loadAlerts('other-viewer');
  render(<MemoryRouter initialEntries={['/alerts/detail/energy-exposure']}>
    <AlertsWorkspace ownerId="sample-viewer" loadAlertsForOwner={async () => data}/>
  </MemoryRouter>);

  expect(await screen.findByRole('alert')).toHaveTextContent('The sample alerts could not be loaded.');
  expect(screen.queryByText('Energy briefing relevant to Sample Energy & Income')).not.toBeInTheDocument();
});
