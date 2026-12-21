import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderSeed, validateLayout } from './generate-seed.mjs'

const layout = JSON.parse(await readFile(new URL('../packages/layout/restaurant-layout.json', import.meta.url), 'utf8'))

test('the committed seed is derived exactly from the canonical layout', async () => {
  const seed = await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8')
  assert.equal(seed.replaceAll('\r\n', '\n'), renderSeed(layout))
  assert.equal(layout.approvedForProduction, false)
})

test('rejects inconsistent inventory and coordinates before generating SQL', () => {
  for (const mutate of [
    (copy) => { copy.seats[0].id = copy.seats[1].id },
    (copy) => { copy.seats[0].table_id = 'missing' },
    (copy) => { copy.tables[0].capacity += 1 },
    (copy) => { copy.seats[0].x = NaN },
    (copy) => { copy.columns[0].z = 1 },
  ]) {
    const copy = structuredClone(layout)
    mutate(copy)
    assert.throws(() => validateLayout(copy))
  }
})

test('quotes catalog text as SQL literals', () => {
  const copy = structuredClone(layout)
  copy.tables[0].code = "T'01"
  assert.ok(renderSeed(copy).includes("'T''01'"))
})
