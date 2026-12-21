import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../node_modules/supabase/dist/supabase.js', import.meta.url))
const result = spawnSync(process.execPath, [entry, 'status', '-o', 'env'], { encoding: 'utf8', windowsHide: true })
if (result.status !== 0) throw new Error('Start the local Supabase stack before preparing integration tests.')
const lines = result.stdout.split(/\r?\n/).filter((line) => /^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=/.test(line))
if (lines.length !== 3) throw new Error('Local integration configuration was incomplete.')
writeFileSync(new URL('../.env.integration.local', import.meta.url), `${lines.join('\n')}\n`, { mode: 0o600 })
console.log('Local integration configuration saved to ignored .env.integration.local; no credential values printed.')
