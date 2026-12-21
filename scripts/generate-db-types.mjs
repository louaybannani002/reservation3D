import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../node_modules/supabase/dist/supabase.js', import.meta.url))
const result = spawnSync(process.execPath, [entry, 'gen', 'types', 'typescript', '--local', '--schema', 'public'], { encoding: 'utf8', windowsHide: true })
if (result.status !== 0 || !result.stdout.includes('export type Database')) throw new Error('Could not generate local database types. Start and migrate the local stack first.')
const source = `${result.stdout.split(/\r?\n/).map((line) => line.trimEnd()).join('\n').trim()}\n`
writeFileSync(new URL('../apps/web/src/lib/database.types.ts', import.meta.url), source)
console.log('Database types updated from the local public schema.')
