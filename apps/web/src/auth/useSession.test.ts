import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import type { BookingClient } from '../api/bookings'
import { useSession } from './useSession'

test('new auth events win over a stale initial session and subscription is cleaned up', async () => {
  let change: (event: string, session: Session | null) => void = () => {}
  let finish: (value: unknown) => void = () => {}
  const unsubscribe = vi.fn()
  const client = { auth: {
    onAuthStateChange: (callback: typeof change) => { change = callback; return { data: { subscription: { unsubscribe } } } },
    getSession: () => new Promise((resolve) => { finish = resolve }),
  } } as unknown as BookingClient
  const { result, unmount } = renderHook(() => useSession(client))
  expect(result.current.loading).toBe(true)
  const session = { user: { id: 'owner' } } as Session
  act(() => change('SIGNED_IN', session))
  await act(async () => { finish({ data: { session: null }, error: null }) })
  expect(result.current.session).toBe(session)
  act(() => change('SIGNED_OUT', null))
  await waitFor(() => expect(result.current.session).toBeNull())
  unmount()
  expect(unsubscribe).toHaveBeenCalledOnce()
})
