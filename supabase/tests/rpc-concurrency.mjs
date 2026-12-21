import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'

const container = 'supabase_db_laromate-reservations'
const seat = '10000000-0000-4000-8000-000000000141'
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`

function session() {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], { stdio: 'pipe' })
  let out = ''
  let err = ''
  let closed = false
  child.stdout.on('data', (chunk) => { out += chunk })
  child.stderr.on('data', (chunk) => { err += chunk })
  child.stdin.on('error', () => {})
  const done = new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) => { closed = true; resolve({ code, out, err }) })
  })
  child.stdin.write("set statement_timeout='45s';\n")
  return {
    child, done,
    write: (sql) => child.stdin.write(`${sql}\n`),
    end: (sql = '') => child.stdin.end(`${sql}\n`),
    async ready() {
      const deadline = Date.now() + 30_000
      while (!out.includes('RPC_READY')) {
        if (closed || Date.now() > deadline) throw new Error(`RPC barrier failed: ${err}`)
        await delay(20)
      }
    },
  }
}

async function sql(command) {
  const client = session()
  client.end(command)
  const result = await client.done
  assert.equal(result.code, 0, result.err)
  return result.out.trim()
}

async function race(actors, call) {
  const clients = actors.map(() => session())
  try {
    for (const [i, client] of clients.entries()) {
      client.write(`begin; set local role authenticated; select set_config('request.jwt.claim.sub',${quote(actors[i])},true); select 'RPC_READY';`)
    }
    // No request starts until all twenty independent sessions are connected.
    await Promise.all(clients.map((client) => client.ready()))
    clients.forEach((client, i) => client.end(`select 'RPC_RESULT:' || (${call(i)})::text; commit;`))
    return await Promise.all(clients.map(async (client) => {
      const result = await client.done
      assert.equal(result.code, 0, result.err)
      const line = result.out.split(/\r?\n/).find((entry) => entry.startsWith('RPC_RESULT:'))
      assert.ok(line, result.out)
      return JSON.parse(line.slice('RPC_RESULT:'.length))
    }))
  } finally {
    clients.forEach((client) => client.child.kill())
    await Promise.allSettled(clients.map((client) => client.done))
  }
}

test('twenty-session RPC races preserve seat, retry, hold and rate limits', { timeout: 240_000 }, async () => {
  const actors = Array.from({ length: 20 }, () => randomUUID())
  const quotaActor = randomUUID()
  const rateActor = randomUUID()
  const ids = [...actors, quotaActor, rateActor].map(quote).join(',')
  const previous = JSON.parse(await sql('select row_to_json(s)::text from public.settings s where id;'))
  try {
    await sql(`insert into auth.users(id) select unnest(array[${ids}]::uuid[]);
      update public.settings set booking_enabled=true, max_party=4, max_seats_per_user=4, max_active_holds=4,
        rpc_calls_per_minute=600, hold_seconds=300,
        opening_hours=(select jsonb_object_agg(d::text,'[{"start":"00:00","end":"24:00"}]'::jsonb) from generate_series(1,7) d);`)

    const held = await race(actors, () => `public.hold_seats(array[${quote(seat)}::uuid],current_date+3,'12:00')`)
    assert.equal(held.filter((result) => result.ok).length, 1, 'exactly one of twenty hold calls succeeds')
    assert.equal(held.filter((result) => result.error?.code === 'SEAT_UNAVAILABLE').length, 19)
    const winner = held.findIndex((result) => result.ok)
    const hold = held[winner].holds[0].id

    const keys = actors.map(() => randomUUID())
    const confirmed = await race(Array(20).fill(actors[winner]), (i) =>
      `public.confirm_reservation(array[${quote(hold)}::uuid],1,'parallel test',${quote(keys[i])}::uuid)`)
    assert.equal(confirmed.filter((result) => result.ok).length, 1, 'exactly one of twenty new confirmations succeeds')
    assert.equal(confirmed.filter((result) => result.error?.code === 'HOLD_NOT_FOUND').length, 19)
    assert.equal(await sql(`select count(*) from public.reservations where user_id=${quote(actors[winner])};`), '1')

    const confirmedIndex = confirmed.findIndex((result) => result.ok)
    const replayed = await race(Array(20).fill(actors[winner]), () =>
      `public.confirm_reservation(array[${quote(hold)}::uuid],1,'parallel test',${quote(keys[confirmedIndex])}::uuid)`)
    assert.ok(replayed.every((result) => result.ok))
    assert.ok(replayed.every((result) => result.reservations[0].id === confirmed[confirmedIndex].reservations[0].id))
    assert.equal(await sql(`select count(*) from public.reservations where user_id=${quote(actors[winner])};`), '1', 'twenty retries do not duplicate the reservation')

    const seatIds = JSON.parse(await sql('select jsonb_agg(id order by id)::text from public.seats;'))
    const quota = await race(Array(20).fill(quotaActor), (i) =>
      `public.hold_seats(array[${quote(seatIds[i])}::uuid],current_date+4,'12:00')`)
    assert.equal(quota.filter((result) => result.ok).length, 4, 'concurrent calls cannot overshoot active hold quota')
    assert.equal(quota.filter((result) => result.error?.code === 'HOLD_LIMIT').length, 16)

    await sql('update public.settings set rpc_calls_per_minute=5;')
    // Avoid straddling a fixed-window boundary during the short burst.
    const seconds = Number(await sql('select extract(second from clock_timestamp());'))
    if (seconds > 40) await delay((61 - seconds) * 1000)
    const limited = await race(Array(20).fill(rateActor), () => "public.get_availability(current_date+3,'12:00')")
    assert.equal(limited.filter((result) => result.ok).length, 5, 'only five calls are accepted in the minute')
    assert.equal(limited.filter((result) => result.error?.code === 'RATE_LIMITED').length, 15)
  } finally {
    await sql(`delete from public.holds where user_id in (${ids});
      delete from public.reservations where user_id in (${ids});
      delete from public.booking_requests where user_id in (${ids});
      delete from auth.users where id in (${ids});
      update public.settings set booking_enabled=${previous.booking_enabled},
        max_party=${previous.max_party}, max_seats_per_user=${previous.max_seats_per_user},
        max_active_holds=${previous.max_active_holds}, rpc_calls_per_minute=${previous.rpc_calls_per_minute},
        hold_seconds=${previous.hold_seconds}, opening_hours=${quote(JSON.stringify(previous.opening_hours))}::jsonb;`)
  }
})
