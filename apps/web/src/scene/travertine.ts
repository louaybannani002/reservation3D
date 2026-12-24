import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'
import { foundation, layout } from './layout'

export function travertineTextures() {
  const settings = foundation.floor
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = settings.textureSize
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Procedural material could not be created.')
  const image = context.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const u = x / canvas.width
    const v = y / canvas.height
    const grain = Math.sin(x * 127.1 + y * 311.7 + settings.seed) * 43758.5453
    const noise = grain - Math.floor(grain)
    // Long, gently wandering mineral bands; no external texture or wood knots.
    const bend = u + 0.04 * Math.sin(v * Math.PI * 2) + 0.015 * Math.sin(v * Math.PI * 6 + u * 9)
    const veins = Math.sin(bend * Math.PI * 5 + 0.7 * Math.sin(v * Math.PI * 4)) * 2.8 + Math.sin(bend * Math.PI * 14) * 1.1
    const grout = u < settings.joint / settings.tileWidth || v < settings.joint / settings.tileLength
    const shade = grout ? 174 : 244 + veins + noise * 3 - (noise > 0.992 ? 10 : 0)
    const index = (y * canvas.width + x) * 4
    image.data[index] = shade
    image.data[index + 1] = shade
    image.data[index + 2] = shade - 3
    image.data[index + 3] = 255
  }
  context.putImageData(image, 0, 0)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const bumpMap = new CanvasTexture(canvas)
  bumpMap.colorSpace = NoColorSpace
  for (const texture of [map, bumpMap]) {
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.set(layout.room.width / settings.tileWidth, layout.room.depth / settings.tileLength)
    texture.anisotropy = 4
  }
  return { map, bumpMap, dispose: () => { map.dispose(); bumpMap.dispose() } }
}
