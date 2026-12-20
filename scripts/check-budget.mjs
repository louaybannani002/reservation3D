import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

async function compressedBytes(directory) {
  let total = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    total += entry.isDirectory()
      ? await compressedBytes(path)
      : gzipSync(await readFile(path)).byteLength
  }
  return total
}

const bytes = await compressedBytes(fileURLToPath(new URL('../apps/web/dist', import.meta.url)))
console.log(`Complete static build: ${bytes.toLocaleString('en-US')} gzip bytes (limit: < 3,000,000).`)
if (bytes >= 3_000_000) throw new Error('Static download budget exceeded')
