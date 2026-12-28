import { StrictMode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useResource } from './hooks';

it('skips discarded mount reads and reloads fresh data after an error', async () => {
  const read = vi.fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error('Temporary outage'))
    .mockResolvedValueOnce('Updated');
  const { result, unmount } = renderHook(() => useResource(read), { wrapper: StrictMode });
  await waitFor(() => expect(result.current.error).toBe('Temporary outage'));
  expect(read).toHaveBeenCalledTimes(1);
  act(() => result.current.refresh());
  await waitFor(() => expect(result.current.data).toBe('Updated'));
  expect(result.current.error).toBeNull();
  expect(read).toHaveBeenCalledTimes(2);
  unmount();
});
