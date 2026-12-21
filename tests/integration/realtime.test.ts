import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { expect, test } from 'vitest'
import type { Database } from '../../apps/web/src/lib/database.types'
import { bookingApi } from '../../apps/web/src/api/bookings'
import { watchAvailability } from '../../apps/web/src/api/availability'
import type { LiveAvailability } from '../../apps/web/src/api/availability'

// Privileged fixture credentials live outside apps/web and never enter Vite.
const config = Object.fromEntries(readFileSync(new URL('../../.env.integration.local', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean).map((line) => {
  const at = line.indexOf('=')
  return [line.slice(0, at), line.slice(at + 1).replace(/^"|"$/g, '')]
}))
const url = config.API_URL!
if (new URL(url).hostname !== '127.0.0.1' || new URL(url).port !== '54321') throw new Error('Integration tests may run only on the disposable local stack.')
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
function sql(statement: string) {
  const result = spawnSync('docker', ['exec', '-i', 'supabase_db_laromate-reservations', 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input: statement, encoding: 'utf8', windowsHide: true })
  if (result.status !== 0) throw new Error('Local integration fixture SQL failed.')
  return result.stdout.trim()
}
async function until(check: () => boolean, timeout: number) {
  const end = performance.now() + timeout
  while (!check()) { if (performance.now() >= end) throw new Error('Expected Realtime state did not arrive before the deadline.'); await delay(10) }
}

test('client B observes client A hold within two seconds through the production subscription controller', async () => {
  const admin = createClient<Database>(url, config.SERVICE_ROLE_KEY!, options)
  const a = createClient<Database>(url, config.ANON_KEY!, options)
  const b = createClient<Database>(url, config.ANON_KEY!, options)
  const users: string[] = []
  let watch: ReturnType<typeof watchAvailability> | undefined
  let current: LiveAvailability | undefined
  const seat = '10000000-0000-4000-8000-000000000111'
  const previous = sql('select jsonb_build_object(\'booking_enabled\',booking_enabled,\'opening_hours\',opening_hours)::text from public.settings where id;')
  const date = sql('select (current_date+3)::text;')
  try {
    sql(`update public.settings set booking_enabled=true, opening_hours=(select jsonb_object_agg(d::text,'[{"start":"00:00","end":"24:00"}]'::jsonb) from generate_series(1,7) d);`)
    for (const client of [a, b]) {
      const email = `integration-${randomUUID()}@example.test`
      const created = await admin.auth.admin.createUser({ email, email_confirm: true })
      if (created.error || !created.data.user) throw new Error('Local Auth fixture creation failed.')
      users.push(created.data.user.id)
      const link = await admin.auth.admin.generateLink({ type: 'magiclink', email })
      if (link.error || !link.data.properties.email_otp) throw new Error('Local email OTP fixture generation failed.')
      const signedIn = await client.auth.verifyOtp({ email, token: link.data.properties.email_otp, type: 'email' })
      if (signedIn.error) throw new Error('Local Auth fixture sign-in failed.')
      const profile = await client.from('profiles').select('id,role').single()
      expect(profile.data).toEqual({ id: created.data.user.id, role: 'user' })
    }
    watch = watchAvailability(b, date, '12:00', (value) => { current = value })
    await until(() => current?.connection === 'live', 20_000)
    expect(current?.snapshot?.seats.find((row) => row.seat_id === seat)?.state).toBe('free')
    const started = performance.now()
    const held = await bookingApi(a).holdSeats([seat], date, '12:00')
    await until(() => current?.snapshot?.seats.find((row) => row.seat_id === seat)?.state === 'held', Math.max(1, 2_000 - (performance.now() - started)))
    const latency = performance.now() - started
    console.info(`Hold visible to client B after ${Math.round(latency)} ms.`)
    expect(latency).toBeLessThan(2_000)
    // This occurs before the 10-second poll; it must be a Realtime delta.
    expect(current?.connection).toBe('live')
    const confirmed = await bookingApi(a).confirmReservation([held.holds[0]!.id], 1, '', randomUUID())
    await until(() => current?.snapshot?.seats.find((row) => row.seat_id === seat)?.state === 'reserved', 2_000)
    await bookingApi(a).cancelReservation(confirmed.reservations[0]!.id)
    await until(() => current?.snapshot?.seats.find((row) => row.seat_id === seat)?.state === 'free', 2_000)
  } finally {
    watch?.stop()
    await Promise.all([a.removeAllChannels(), b.removeAllChannels()])
    for (const id of users) {
      sql(`delete from public.holds where user_id='${id}'::uuid; delete from public.reservations where user_id='${id}'::uuid; delete from public.booking_requests where user_id='${id}'::uuid;`)
      await admin.auth.admin.deleteUser(id)
    }
    sql(`update public.settings set booking_enabled=(p.v->>'booking_enabled')::boolean,opening_hours=p.v->'opening_hours' from (select '${previous.replaceAll("'", "''")}'::jsonb v) p where id;`)
  }
})
