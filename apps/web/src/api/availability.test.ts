import { afterEach, expect, test, vi } from 'vitest'
import { watchAvailability } from './availability'
import type { LiveAvailability } from './availability'
import type { BookingClient } from './bookings'

afterEach(() => vi.useRealTimers())
const period = '["2030-01-01 11:00:00+00","2030-01-01 11:30:00+00")'
function fixture() {
  type Event = { new: Record<string, unknown>; old: Record<string, unknown> }
  const handlers = new Map<string, (event: Event) => void>()
  let status: (value: string) => void = () => {}
  const channel = { on: vi.fn((_type: string, filter: { event: string }, handler: (event: Event) => void) => { handlers.set(filter.event, handler); return channel }), subscribe: vi.fn((callback: typeof status) => { status = callback; return channel }) }
  const rpc = vi.fn().mockResolvedValue({ data: { ok: true, period, booking_enabled: true, seats: [{ seat_id: 'a', state: 'free' }] }, error: null })
  const client = { rpc, channel: vi.fn(() => channel), removeChannel: vi.fn().mockResolvedValue('ok') }
  const values: LiveAvailability[] = []
  const watch = watchAvailability(client as unknown as BookingClient, '2030-01-01', '12:00', (value) => values.push(value))
  return { rpc, client, values, watch, status: (value: string) => status(value), delta: (event: string, row: Record<string, unknown>) => handlers.get(event)?.({ new: row, old: row }) }
}
test('loads first, resyncs after subscribe, filters deltas and removes subscriptions', async () => {
  vi.useFakeTimers()
  const f = fixture()
  expect(f.client.channel).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(0)
  expect(f.client.channel).toHaveBeenCalledWith(expect.any(String), { config: { postgres_changes_options: { wait: true } } })
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('free')
  f.status('SUBSCRIBED')
  await vi.advanceTimersByTimeAsync(0)
  expect(f.rpc).toHaveBeenCalledTimes(2)
  f.delta('INSERT', { seat_id: 'a', period_start: '2030-01-02T11:00:00Z', state: 'held' })
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('free')
  f.delta('INSERT', { seat_id: 'a', period_start: '2030-01-01T11:00:00Z', state: 'held' })
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('held')
  f.delta('UPDATE', { seat_id: 'a', period_start: '2030-01-01T11:00:00Z', state: 'reserved' })
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('reserved')
  f.delta('DELETE', { seat_id: 'a', period_start: '2030-01-01T11:00:00Z' })
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('free')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(f.rpc).toHaveBeenCalledTimes(2)
  f.watch.stop()
  expect(f.client.removeChannel).toHaveBeenCalledTimes(1)
})
test('polls at ten seconds on failure and refreshes after reconnect', async () => {
  vi.useFakeTimers()
  const f = fixture()
  await vi.advanceTimersByTimeAsync(0)
  f.status('CHANNEL_ERROR')
  await vi.advanceTimersByTimeAsync(9_999)
  expect(f.rpc).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(f.rpc).toHaveBeenCalledTimes(2)
  f.status('SUBSCRIBED')
  await vi.advanceTimersByTimeAsync(0)
  expect(f.values.at(-1)?.connection).toBe('live')
  f.watch.stop()
  const count = f.rpc.mock.calls.length
  await vi.advanceTimersByTimeAsync(30_000)
  expect(f.rpc).toHaveBeenCalledTimes(count)
})
test('a stale snapshot cannot overwrite an incoming live delta', async () => {
  vi.useFakeTimers()
  const f = fixture()
  await vi.advanceTimersByTimeAsync(0)
  let resolve: (value: unknown) => void = () => {}
  f.rpc.mockReturnValueOnce(new Promise((done) => { resolve = done }))
  f.status('SUBSCRIBED')
  f.delta('INSERT', { seat_id: 'a', period_start: '2030-01-01T11:00:00Z', state: 'held' })
  resolve({ data: { ok: true, period, booking_enabled: true, seats: [{ seat_id: 'a', state: 'free' }] }, error: null })
  await vi.advanceTimersByTimeAsync(0)
  expect(f.values.at(-1)?.snapshot?.seats[0]?.state).toBe('held')
  f.watch.stop()
})
