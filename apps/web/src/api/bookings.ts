import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '../lib/database.types'

export type SeatState = 'free' | 'held' | 'reserved' | 'mine'
export type Availability = { ok: true; period: string; booking_enabled: boolean; seats: { seat_id: string; state: SeatState }[] }
export type Hold = { id: string; seat_id: string; expires_at: string }
export type Confirmation = { ok: true; idempotency_key: string; party_size: number; notes: string; reservations: { id: string; seat_id: string; table_id: string; period: string; status: 'confirmed' | 'cancelled' | 'no_show' }[] }
export type BookingClient = SupabaseClient<Database>

const messages: Record<string, string> = {
  RATE_LIMITED: 'Too many requests. Please wait a minute.',
  BOOKING_DISABLED: 'Online booking is not available yet.',
  CLOSED: 'The restaurant is closed for this slot.',
  INVALID_SLOT: 'Choose a future time within the booking window.',
  INVALID_IDS: 'Choose valid, distinct seats.', UNKNOWN_SEAT: 'This seat is no longer available.',
  SEAT_UNAVAILABLE: 'Someone else has taken one of these seats. Please choose again.',
  HOLD_LIMIT: 'Release an existing hold before choosing more seats.',
  SEAT_LIMIT: 'You have reached the seat limit for this time.', PARTY_LIMIT: 'This party exceeds the booking limit.',
  HOLD_NOT_FOUND: 'This hold is no longer available.', HOLD_EXPIRED: 'Your hold expired. Please select seats again.',
  INVALID_REQUEST: 'Check the booking details and try again.',
  IDEMPOTENCY_CONFLICT: 'This retry does not match the original booking.',
  RESERVATION_NOT_FOUND: 'This reservation is not available.',
  RESERVATION_NOT_ACTIVE: 'This reservation cannot be cancelled.',
  CANCELLATION_CLOSED: 'The cancellation deadline has passed.',
  AUTH_REQUIRED: 'Please sign in again.', NETWORK: 'Connection lost. Please try again.',
  INVALID_RESPONSE: 'The booking service returned an unexpected response.',
  SERVICE_ERROR: 'The booking service is unavailable. Please try again.',
}
export class BookingError extends Error {
  constructor(public readonly code: string) { super(messages[code] ?? messages.SERVICE_ERROR) }
}
type ObjectValue = Record<string, unknown>
const object = (value: unknown): value is ObjectValue => value !== null && typeof value === 'object' && !Array.isArray(value)
const strings = (value: ObjectValue, keys: string[]) => keys.every((key) => typeof value[key] === 'string')
const list = (value: unknown, check: (row: ObjectValue) => boolean) => Array.isArray(value) && value.every((row: unknown) => object(row) && check(row))

async function result<T>(request: PromiseLike<{ data: Json | null; error: { code?: string } | null }>, valid: (data: ObjectValue) => boolean): Promise<T> {
  let response
  try { response = await request } catch { throw new BookingError('NETWORK') }
  if (response.error) throw new BookingError(response.error.code === '42501' || response.error.code === 'PGRST301' ? 'AUTH_REQUIRED' : 'SERVICE_ERROR')
  const data: unknown = response.data
  if (!object(data)) throw new BookingError('INVALID_RESPONSE')
  if (data.ok === false && object(data.error) && typeof data.error.code === 'string') throw new BookingError(data.error.code)
  if (data.ok !== true || !valid(data)) throw new BookingError('INVALID_RESPONSE')
  return data as T
}

export function bookingApi(client: BookingClient, changed: () => void = () => {}) {
  async function mutation<T>(request: Promise<T>) { const value = await request; changed(); return value }
  return {
    getAvailability: (date: string, slot: string) => result<Availability>(client.rpc('get_availability', { date, slot }), (d) =>
      strings(d, ['period']) && typeof d.booking_enabled === 'boolean' && list(d.seats, (s) => strings(s, ['seat_id']) && ['free', 'held', 'reserved', 'mine'].includes(String(s.state)))),
    holdSeats: (seat_ids: string[], date: string, slot: string) => mutation(result<{ ok: true; holds: Hold[] }>(client.rpc('hold_seats', { seat_ids, date, slot }), (d) => list(d.holds, (h) => strings(h, ['id', 'seat_id', 'expires_at'])))),
    releaseHold: (hold_id: string) => mutation(result<{ ok: true; hold_id: string }>(client.rpc('release_hold', { hold_id }), (d) => strings(d, ['hold_id']))),
    confirmReservation: (hold_ids: string[], party_size: number, notes: string, idempotency_key: string) => mutation(result<Confirmation>(client.rpc('confirm_reservation', { hold_ids, party_size, notes, idempotency_key }), (d) =>
      strings(d, ['idempotency_key', 'notes']) && typeof d.party_size === 'number' && list(d.reservations, (r) => strings(r, ['id', 'seat_id', 'table_id', 'period']) && ['confirmed', 'cancelled', 'no_show'].includes(String(r.status))))),
    cancelReservation: (id: string) => mutation(result<{ ok: true; reservation_id: string; status: 'cancelled' }>(client.rpc('cancel_reservation', { id }), (d) => strings(d, ['reservation_id']) && d.status === 'cancelled')),
  }
}
