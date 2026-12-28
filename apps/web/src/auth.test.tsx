import { StrictMode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from './api';
import { AuthProvider, useAuth } from './auth';

function SessionStatus() {
  const { loading, session, error } = useAuth();
  return <p>{loading ? 'Loading' : error ?? session.user?.role ?? 'Signed out'}</p>;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('checks the session once per mount under StrictMode without caching across visitors', async () => {
  const session = vi.spyOn(api, 'get').mockResolvedValueOnce({
    user: null, csrfToken: null, googleConfigured: false,
  }).mockRejectedValueOnce(new Error('Service unavailable'));
  const mount = () => render(<StrictMode><AuthProvider><SessionStatus/></AuthProvider></StrictMode>);
  const first = mount();
  expect(await screen.findByText('Signed out')).toBeVisible();
  expect(session).toHaveBeenCalledExactlyOnceWith('auth/session');
  first.unmount();
  mount();
  expect(await screen.findByText('Service unavailable')).toBeVisible();
  expect(session).toHaveBeenCalledTimes(2);
});
