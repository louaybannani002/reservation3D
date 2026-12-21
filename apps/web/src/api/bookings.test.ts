import { expect, test, vi } from 'vitest'
import { bookingApi, BookingError } from './bookings'
import type { BookingClient } from './bookings'

test('maps business and transport errors without leaking server details', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: { ok: false, error: { code: 'SEAT_UNAVAILABLE', message: 'internal detail' } }, error: null })
  const api = bookingApi({ rpc } as unknown as BookingClient)
  await expect(api.holdSeats(['seat'], '2030-01-01', '12:00')).rejects.toMatchObject({ code: 'SEAT_UNAVAILABLE', message: expect.not.stringContaining('internal') })
  rpc.mockResolvedValue({ data: null, error: { code: '42501' } })
  await expect(api.getAvailability('2030-01-01', '12:00')).rejects.toMatchObject({ code: 'AUTH_REQUIRED' })
  rpc.mockResolvedValue({ data: { ok: true, seats: 'invalid' }, error: null })
  await expect(api.getAvailability('2030-01-01', '12:00')).rejects.toBeInstanceOf(BookingError)
  rpc.mockRejectedValue(new Error('private network detail'))
  await expect(api.releaseHold('hold')).rejects.toMatchObject({ code: 'NETWORK' })
})

test('wraps every mutation with named arguments and invalidates only on success', async () => {
  const rpc = vi.fn()
  const changed = vi.fn()
  const api = bookingApi({ rpc } as unknown as BookingClient, changed)
  rpc.mockResolvedValue({ data: { ok: true, holds: [{ id: 'h', seat_id: 's', expires_at: '2030-01-01' }] }, error: null })
  await api.holdSeats(['s'], '2030-01-01', '12:00')
  expect(rpc).toHaveBeenLastCalledWith('hold_seats', { seat_ids: ['s'], date: '2030-01-01', slot: '12:00' })
  rpc.mockResolvedValue({ data: { ok: true, hold_id: 'h' }, error: null })
  await api.releaseHold('h')
  expect(rpc).toHaveBeenLastCalledWith('release_hold', { hold_id: 'h' })
  rpc.mockResolvedValue({ data: { ok: true, idempotency_key: 'k', party_size: 1, notes: '', reservations: [] }, error: null })
  await api.confirmReservation(['h'], 1, '', 'k')
  expect(rpc).toHaveBeenLastCalledWith('confirm_reservation', { hold_ids: ['h'], party_size: 1, notes: '', idempotency_key: 'k' })
  rpc.mockResolvedValue({ data: { ok: true, reservation_id: 'r', status: 'cancelled' }, error: null })
  await api.cancelReservation('r')
  expect(rpc).toHaveBeenLastCalledWith('cancel_reservation', { id: 'r' })
  expect(changed).toHaveBeenCalledTimes(4)
})
