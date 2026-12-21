import { bookingApi, BookingError } from './bookings'
import type { Availability, BookingClient, SeatState } from './bookings'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type LiveAvailability = { snapshot: Availability | null; connection: 'loading' | 'live' | 'reconnecting' | 'polling'; error: string | null }

// One controller per mounted date/slot view. The snapshot is authoritative;
// public deltas never infer an owner from a PII-free occupancy row.
export function watchAvailability(client: BookingClient, date: string, slot: string, emit: (value: LiveAvailability) => void) {
  const api = bookingApi(client)
  let state: LiveAvailability = { snapshot: null, connection: 'loading', error: null }
  let stopped = false
  let channel: RealtimeChannel | null = null
  let periodStart = ''
  let subscribed = false
  let loading = false
  let dirty = false
  let revision = 0
  let retryDelay = 1_000
  let retry: ReturnType<typeof setTimeout> | undefined
  let reconcile: ReturnType<typeof setTimeout> | undefined
  let pauseUntil = 0
  const publish = () => { if (!stopped) emit({ ...state }) }
  const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

  async function refresh() {
    if (stopped || !visible() || Date.now() < pauseUntil) return
    if (loading) { dirty = true; return }
    loading = true
    const startedRevision = revision
    try {
      const snapshot = await api.getAvailability(date, slot)
      if (stopped) return
      // If a delta arrived during the query, do not overwrite it with an older
      // HTTP snapshot. Re-read once the current response completes.
      if (startedRevision !== revision) { dirty = true; return }
      const start = snapshot.period.match(/^\["?([^",]+)/)?.[1]
      if (!start || !Number.isFinite(Date.parse(start))) throw new BookingError('INVALID_RESPONSE')
      periodStart = new Date(start).toISOString()
      state = { snapshot, connection: subscribed ? 'live' : 'polling', error: null }
      publish()
      if (!channel) connect()
    } catch (error) {
      if (stopped) return
      if (error instanceof BookingError && error.code === 'RATE_LIMITED') pauseUntil = Date.now() + 60_000
      state = { ...state, connection: 'polling', error: error instanceof Error ? error.message : 'Availability could not be loaded.' }
      publish()
    } finally {
      loading = false
      if (dirty && !stopped) { dirty = false; scheduleRefresh() }
    }
  }
  function scheduleRefresh() {
    if (reconcile || stopped) return
    reconcile = setTimeout(() => { reconcile = undefined; void refresh() }, 100)
  }
  function delta(row: Record<string, unknown>, deleted: boolean) {
    if (stopped || typeof row.period_start !== 'string' || Date.parse(row.period_start) !== Date.parse(periodStart) || typeof row.seat_id !== 'string') return
    const next: SeatState = deleted ? 'free' : row.state === 'held' ? 'held' : 'reserved'
    if (!deleted && row.state !== 'held' && row.state !== 'reserved') return
    revision++
    const wasMine = state.snapshot?.seats.some((seat) => seat.seat_id === row.seat_id && seat.state === 'mine')
    if (state.snapshot) state = { ...state, snapshot: { ...state.snapshot, seats: state.snapshot.seats.map((seat) => seat.seat_id === row.seat_id ? { ...seat, state: next } : seat) } }
    publish()
    if (wasMine) scheduleRefresh()
  }
  function connect() {
    if (stopped || !periodStart) return
    // Joining the websocket alone does not mean Postgres replication is ready.
    const current = client.channel(`availability:${periodStart}:${crypto.randomUUID()}`, {
      config: { postgres_changes_options: { wait: true } },
    })
    channel = current
    const filter = `period_start=eq.${periodStart}`
    const receive = (row: Record<string, unknown>, deleted: boolean) => { if (channel === current) delta(row, deleted) }
    current.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'seat_status', filter }, (event) => receive(event.new, false))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'seat_status', filter }, (event) => receive(event.new, false))
      // DELETE filters are unsupported. Both primary-key fields are public.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'seat_status' }, (event) => receive(event.old, true))
      .subscribe((status) => {
        if (stopped || channel !== current) return
        if (status === 'SUBSCRIBED') {
          clearTimeout(retry)
          retry = undefined
          subscribed = true
          retryDelay = 1_000
          // Covers the initial snapshot/subscription gap and every reconnect.
          void refresh()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          subscribed = false
          state = { ...state, connection: 'reconnecting' }
          publish()
          if (!retry) retry = setTimeout(() => {
            retry = undefined
            if (stopped) return
            channel = null
            void client.removeChannel(current)
            connect()
          }, retryDelay)
          retryDelay = Math.min(retryDelay * 2, 30_000)
        }
      })
  }
  const poll = setInterval(() => { if (!subscribed || state.error) void refresh() }, 10_000)
  const resume = () => { if (visible()) void refresh() }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', resume)
  if (typeof window !== 'undefined') window.addEventListener('online', resume)
  publish()
  void refresh()
  return {
    refresh,
    stop() {
      stopped = true
      clearInterval(poll)
      clearTimeout(retry)
      clearTimeout(reconcile)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', resume)
      if (typeof window !== 'undefined') window.removeEventListener('online', resume)
      if (channel) void client.removeChannel(channel)
    },
  }
}
