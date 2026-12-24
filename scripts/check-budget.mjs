import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

async function compressedBytes(directory) {
  let total = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) total += await compressedBytes(path)
    else {
      const content = await readFile(path)
      if (/\.(png|jpe?g|webp|avif|gif|ktx2?|hdr|exr)$/i.test(entry.name) && content.byteLength >= 150_000) {
        throw new Error(`Texture exceeds the 150 KB limit: ${entry.name}`)
      }
      total += gzipSync(content).byteLength
    }
  }
  return total
}

const bytes = await compressedBytes(fileURLToPath(new URL('../apps/web/dist', import.meta.url)))
console.log(`Complete static build: ${bytes.toLocaleString('en-US')} gzip bytes (limit: < 3,000,000).`)
if (bytes >= 3_000_000) throw new Error('Static download budget exceeded')
