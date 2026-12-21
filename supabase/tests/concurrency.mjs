import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'

// Local Docker socket authentication only: no URL, password, or hosted project.
const container = 'supabase_db_laromate-reservations'
const table = '10000000-0000-4000-8000-000000000005'
const seat = '10000000-0000-4000-8000-000000000151'

function session() {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], { stdio: 'pipe' })
  let stdout = ''
  let stderr = ''
  let closed = false
  child.stdout.on('data', (chunk) => { stdout += chunk })
  child.stderr.on('data', (chunk) => { stderr += chunk })
  const done = new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code) => { closed = true; resolve({ code, stdout, stderr }) })
  })
  child.stdin.on('error', () => {})
  child.stdin.write('\\set VERBOSITY verbose\nset statement_timeout = \'15s\';\n')
  return {
    child, done,
    write: (sql) => child.stdin.write(`${sql}\n`),
    end: (sql = '') => child.stdin.end(`${sql}\n`),
    async waitFor(marker) {
      const deadline = Date.now() + 20_000
      while (!stdout.includes(marker)) {
        if (closed || Date.now() > deadline) throw new Error(`Database barrier failed: ${stderr}`)
        await delay(20)
      }
    },
    isClosed: () => closed,
  }
}

async function sql(command) {
  const client = session()
  client.end(command)
  const result = await client.done
  assert.equal(result.code, 0, result.stderr)
  return result.stdout
}

function insert(kind, owner, range) {
  if (kind === 'hold') return `insert into public.holds(user_id,seat_id,period) values ('${owner}','${seat}','${range}');`
  return `insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values ('${owner}','${table}','${seat}','${range}','${randomUUID()}');`
}

test('independent sessions serialize conflicting claims and preserve adjacent slots', { timeout: 180_000 }, async () => {
  const firstOwner = randomUUID()
  const secondOwner = randomUUID()
  await sql(`insert into auth.users(id) values ('${firstOwner}'),('${secondOwner}');`)
  try {
    for (const [firstKind, secondKind, adjacent, repeatableRead] of [
      ['reservation', 'reservation', false],
      ['hold', 'hold', false],
      ['hold', 'reservation', false],
      ['reservation', 'hold', false],
      ['hold', 'reservation', false, true],
      ['reservation', 'reservation', true],
    ]) {
      const a = session()
      const b = session()
      try {
        a.write(`begin; ${insert(firstKind, firstOwner, '[2031-01-01 18:00+00,2031-01-01 19:00+00)')} select 'first_locked';`)
        await a.waitFor('first_locked')
        b.end(`begin${repeatableRead ? ' isolation level repeatable read' : ''}; select count(*) from private.seat_claims; select 'second_attempting'; ${insert(secondKind, secondOwner, adjacent
          ? '[2031-01-01 19:00+00,2031-01-01 20:00+00)'
          : '[2031-01-01 18:30+00,2031-01-01 19:30+00)')} commit;`)
        await b.waitFor('second_attempting')
        await delay(100)
        assert.equal(b.isClosed(), false, 'second session must wait while the seat is locked')
        a.end('commit;')
        const [first, second] = await Promise.all([a.done, b.done])
        assert.equal(first.code, 0, first.stderr)
        if (adjacent) {
          assert.equal(second.code, 0, second.stderr)
          assert.equal((await sql(`select count(*) from public.seat_status where seat_id='${seat}';`)).trim(), '4')
        } else {
          assert.notEqual(second.code, 0)
          assert.match(second.stderr, /23P01/, `${firstKind} versus ${secondKind}: ${second.stderr}`)
          assert.equal((await sql(`select count(*) from private.seat_claims where seat_id='${seat}';`)).trim(), '1')
        }
      } finally {
        // Closing an unfinished psql session rolls back its open transaction.
        a.child.kill()
        b.child.kill()
        await Promise.allSettled([a.done, b.done])
        await sql(`delete from public.holds where user_id in ('${firstOwner}','${secondOwner}'); delete from public.reservations where user_id in ('${firstOwner}','${secondOwner}');`)
      }
    }
  } finally {
    await sql(`delete from public.holds where user_id in ('${firstOwner}','${secondOwner}'); delete from public.reservations where user_id in ('${firstOwner}','${secondOwner}'); delete from auth.users where id in ('${firstOwner}','${secondOwner}');`)
  }
})
