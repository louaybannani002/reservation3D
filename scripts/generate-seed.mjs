import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const layoutUrl = new URL('../packages/layout/restaurant-layout.json', import.meta.url)
const seedUrl = new URL('../supabase/seed.sql', import.meta.url)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function validateLayout(layout) {
  if (layout.schemaVersion !== 1 || layout.units !== 'meters' || layout.rotationUnits !== 'radians') {
    throw new Error('Unsupported layout format')
  }
  const ids = new Set()
  const codes = new Set()
  const tables = new Map()
  const labels = new Set()
  for (const dimension of ['width', 'depth', 'height']) {
    if (!Number.isFinite(layout.room[dimension]) || !(layout.room[dimension] > 0)) throw new Error('Invalid room dimensions')
  }
  function position(item) {
    if (ids.has(item.id)) throw new Error('Duplicate layout ID')
    ids.add(item.id)
    if (![item.x, item.z, item.rotation].every(Number.isFinite)) throw new Error('Invalid position')
    if (item.x < 0 || item.x > layout.room.width || item.z > 0 || item.z < -layout.room.depth) {
      throw new Error('Position is outside the room')
    }
    if (Math.abs(item.rotation) > 2 * Math.PI + 0.000001) throw new Error('Invalid rotation')
  }
  for (const table of layout.tables) {
    position(table)
    if (!uuid.test(table.id) || !['rectangle', 'round', 'oval'].includes(table.shape)) throw new Error('Invalid table')
    if (typeof table.code !== 'string' || !table.code || table.code.length > 40 || codes.has(table.code)) throw new Error('Invalid table code')
    if (typeof table.zone !== 'string' || !table.zone || table.zone.length > 80) throw new Error('Invalid table zone')
    if (!Number.isInteger(table.capacity) || table.capacity < 1 || table.capacity > 50) throw new Error('Invalid capacity')
    codes.add(table.code)
    tables.set(table.id, { ...table, count: 0 })
  }
  for (const seat of layout.seats) {
    position(seat)
    const table = tables.get(seat.table_id)
    if (!uuid.test(seat.id) || !table) throw new Error('Invalid seat table reference')
    const label = `${seat.table_id}:${seat.label}`
    if (typeof seat.label !== 'string' || !seat.label || seat.label.length > 80 || labels.has(label)) throw new Error('Invalid seat label')
    labels.add(label)
    table.count += 1
  }
  for (const table of tables.values()) {
    if (table.count !== table.capacity) throw new Error('Seat count must match table capacity')
  }
  for (const component of [...layout.banquettes, ...layout.columns, layout.bar, layout.door, layout.divider]) {
    position(component)
  }
}

export function renderSeed(layout) {
  validateLayout(layout)
  const literal = (value) => typeof value === 'number' ? String(value) : `'${value.replaceAll("'", "''")}'`
  function insert(table, columns, rows) {
    if (!rows.length) return ''
    return `insert into public.${table} (${columns.join(', ')}) values\n${rows.map((row) => `  (${columns.map((key) => literal(row[key])).join(', ')})`).join(',\n')}\non conflict (id) do update set\n${columns.filter((key) => key !== 'id').map((key) => `  ${key} = excluded.${key}`).join(',\n')};\n`
  }
  return [
    '-- Derived from packages/layout/restaurant-layout.json. Edit JSON, then run npm run layout:seed.',
    '-- ESTIMATED local development fixtures only; not approved production inventory.',
    '-- Upserts preserve IDs and never silently delete seats referenced by bookings.',
    'begin;',
    insert('restaurant_tables', ['id', 'code', 'zone', 'shape', 'capacity', 'x', 'z', 'rotation'], layout.tables),
    insert('seats', ['id', 'table_id', 'label', 'x', 'z'], layout.seats),
    'commit;\n',
  ].join('\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const layout = JSON.parse(await readFile(layoutUrl, 'utf8'))
  const sql = renderSeed(layout)
  if (process.argv.includes('--check')) {
    if ((await readFile(seedUrl, 'utf8')).replaceAll('\r\n', '\n') !== sql) throw new Error('Seed is stale; run npm run layout:seed')
  } else {
    await writeFile(seedUrl, sql)
  }
  console.log(`Layout seed verified: ${layout.tables.length} tables, ${layout.seats.length} seats (ESTIMATED).`)
}
